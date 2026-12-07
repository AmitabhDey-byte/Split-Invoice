import os
from concurrent.futures import ThreadPoolExecutor
from threading import Lock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.config import Settings
from app.core.errors import AppError
from app.data.tables import LoginSession, Project, ShareLink
from app.domain.projects import identifier
from app.main import create_app

REQUEST = {"X-Split-Request": "1"}


class Gateway:
    def __init__(self):
        self.prepared = 0
        self.calls = 0
        self.delay_once = False
        self.lock = Lock()

    def prepare(self, project, row, keys):
        self.prepared += 1
        assert len(keys["recipients"]) == len(row.amounts)
        return {"hash": "a" * 64, "envelope": "signed-test-envelope", "expires": 9999999999}

    def confirm(self, attempt):
        with self.lock:
            self.calls += 1
            if self.delay_once and self.calls == 1:
                raise AppError("payment_pending", "Check again.", 503)
        return {"successful": True, "hash": attempt["hash"], "ledger": 42}


@pytest.fixture
def app(tmp_path):
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{tmp_path / 'test.db'}",
        local_key_file=tmp_path / "key",
    )
    return create_app(settings, Gateway())


@pytest.fixture
def client(app):
    with TestClient(app, headers=REQUEST) as browser:
        yield browser


def demo(client):
    assert client.post("/api/session/demo").status_code == 201
    project_id = client.get("/api/projects").json()[0]["id"]
    return client.get(f"/api/projects/{project_id}").json()


def share(client, action, token, version=1):
    return client.post(
        f"/api/share/{action}", headers={"Authorization": f"Bearer {token}"}, json={"version": version}
    )


def endpoint(project, row):
    return f"/api/projects/{project['id']}/milestones/{row['id']}"


def test_site_contact_settings_are_public_without_other_environment_values(tmp_path):
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=f"sqlite:///{tmp_path / 'site.db'}",
        local_key_file=tmp_path / "key",
        legal_operator_name="Example Operator",
        privacy_contact_email="privacy@example.com",
    )
    with TestClient(create_app(settings, Gateway())) as client:
        response = client.get("/api/site-info")
        assert response.status_code == 200
        assert response.json() == {
            "operator": "Example Operator",
            "privacyEmail": "privacy@example.com",
            "supportEmail": "privacy@example.com",
        }


def test_owner_scope_session_and_encrypted_wallets(client, app):
    assert client.get("/api/projects").status_code == 401
    project = demo(client)
    runtime = app.state.runtime
    with runtime.db.session() as db:
        stored = db.get(Project, project["id"])
        seeds = runtime.vault.unpack(stored.wallet_keys)
        assert "payer" in seeds
        assert seeds["payer"] not in stored.wallet_keys
        assert seeds["payer"] not in str(project)
        assert client.cookies.get("split_session") not in db.scalars(select(LoginSession.digest)).all()
    with TestClient(app, headers=REQUEST) as another:
        demo(another)
        assert another.get(f"/api/projects/{project['id']}").status_code == 404
        assert (
            another.patch(
                endpoint(project, project["milestones"][0]), json={"version": 1, "amounts": [500, 300, 200]}
            ).status_code
            == 404
        )
    assert client.post("/api/session/logout").status_code == 204
    assert client.get("/api/projects").status_code == 401


def test_origin_body_and_cookie_controls(client):
    assert client.post("/api/session/demo", headers={"Origin": "https://another.example"}).status_code == 403
    assert client.post("/api/session/demo", headers={"X-Split-Request": "0"}).status_code == 403
    assert client.post("/api/session/demo", content=b"x" * 16385).status_code == 413
    assert client.post("/api/session/demo", content="some text").status_code == 415
    response = client.post("/api/session/demo")
    assert "HttpOnly" in response.headers["set-cookie"]
    assert "SameSite=lax" in response.headers["set-cookie"]
    assert response.headers["cache-control"] == "no-store"
    assert "frame-ancestors 'none'" in response.headers["content-security-policy"]


def test_registration_login_and_cleanup(client):
    email = f"{identifier()}@example.com"
    body = {"name": "Studio", "email": email, "password": "a sufficiently long password"}
    assert client.post("/api/session/register", json=body).status_code == 201
    assert client.get("/api/projects").json() == []
    assert client.post("/api/session/logout").status_code == 204
    assert (
        client.post("/api/session/login", json={"email": email, "password": "another long password"}).status_code
        == 401
    )
    assert (
        client.post("/api/session/login", json={"email": email, "password": body["password"]}).status_code == 200
    )


def test_project_totals_keep_exact_cents_and_dynamic_team_sizes(client):
    demo(client)
    payload = {
        "title": "Short film",
        "client": "Film studio",
        "description": "Production and edits",
        "members": [{"name": "Cameron", "role": "Producer"}, {"name": "Morgan", "role": "Editor"}],
        "milestones": [
            {"title": "Delivery", "note": "Final cut", "due": "2027-01-03", "amounts": ["1.25", "99.99"]}
        ],
    }
    created = client.post("/api/projects", json=payload)
    assert created.status_code == 201
    row = created.json()["milestones"][0]
    assert row["total"] == 10124 and len(row["reviews"]) == 2
    cards = client.get("/api/projects").json()
    assert cards[0]["total"] == 10124 and cards[0]["count"] == 1
    payload["milestones"][0]["amounts"][0] = "1.251"
    assert client.post("/api/projects", json=payload).status_code == 422


def test_split_revision_role_boundaries_and_rotation(client):
    project = demo(client)
    row = project["milestones"][0]
    assert share(client, "pay", row["checkout"]).json()["code"] == "approval_required"
    assert share(client, "pay", row["reviews"][0]).status_code == 403
    assert share(client, "approve", row["checkout"]).status_code == 403
    patch = client.patch(endpoint(project, row), json={"version": 1, "amounts": [550, 300, 150]})
    assert patch.status_code == 200
    assert patch.json()["milestones"][0]["approvals"] == []
    assert share(client, "approve", row["reviews"][0]).json()["code"] == "stale_revision"
    share_data = share(client, "approve", row["reviews"][0], 2).json()
    assert share_data["milestone"]["approvals"] == [0]
    assert row["checkout"] not in str(share_data)
    rotated = client.post(f"{endpoint(project, row)}/rotate-links").json()["milestones"][0]
    assert rotated["approvals"] == [0]
    assert share(client, "approve", row["reviews"][0], 2).status_code == 404
    assert share(client, "approve", rotated["reviews"][1], 2).status_code == 200


def test_expired_link_and_payment_retry(client, app):
    project = demo(client)
    row = project["milestones"][0]
    for token in row["reviews"]:
        assert share(client, "approve", token).status_code == 200
    runtime = app.state.runtime
    runtime.stellar.delay_once = True
    assert share(client, "pay", row["checkout"]).json()["code"] == "payment_pending"
    assert client.patch(endpoint(project, row), json={"version": 1, "amounts": [500, 300, 200]}).status_code == 409
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: share(client, "pay", row["checkout"]), range(2)))
    assert all(response.status_code == 200 for response in responses)
    assert responses[0].json()["milestone"]["receipt"] == responses[1].json()["milestone"]["receipt"]
    assert runtime.stellar.prepared == 1
    with runtime.db.session(write=True) as db:
        access = db.get(ShareLink, row["checkout"].split(".")[0])
        access.expires_at = access.expires_at.replace(year=2000)
    assert client.get("/api/share", headers={"Authorization": f"Bearer {row['checkout']}"}).status_code == 404
