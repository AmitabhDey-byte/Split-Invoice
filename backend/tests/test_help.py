import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app import main
from app.core.config import Settings
from app.domain.help.gemini import Gemini


def settings_for(tmp_path, key=None):
    return Settings(
        _env_file=None,
        environment="test",
        database_url=f"sqlite:///{tmp_path / 'help.db'}",
        local_key_file=tmp_path / "key",
        gemini_api_key=key,
    )


def test_help_answers_from_public_docs_without_a_key(tmp_path):
    with TestClient(main.create_app(settings_for(tmp_path)), headers={"X-Split-Request": "1"}) as client:
        library = client.get("/api/help").json()
        assert library["geminiEnabled"] is False
        assert len(library["articles"]) >= 8
        answer = client.post("/api/help/ask", json={"question": "My checkout is locked"}).json()
        assert answer["mode"] == "docs"
        assert answer["sources"][0]["url"] == "/help#checkout-locked"
        assert "every collaborator approves" in answer["answer"]
        unrelated = client.post("/api/help/ask", json={"question": "How do I bake a chocolate cake?"}).json()
        assert unrelated["mode"] == "unanswered"
        assert unrelated["sources"] == []


@pytest.mark.parametrize("citation, mode", [("expired-link", "gemini"), ("made-up-url", "docs")])
def test_gemini_receives_relevant_excerpts_and_can_only_cite_retrieved_ids(tmp_path, monkeypatch, citation, mode):
    def respond(request):
        assert request.headers["x-goog-api-key"] == "test-gemini-key"
        assert "test-gemini-key" not in str(request.url)
        assert request.url.path.endswith(":generateContent")
        payload = json.loads(request.content)
        assert payload["generationConfig"]["responseMimeType"] == "application/json"
        data = json.loads(payload["contents"][0]["parts"][0]["text"])
        assert data["excerpts"][0]["id"] == "expired-link"
        assert "someone@example.com" not in str(data)
        assert "[email removed]" in data["question"]
        assert data["recent_questions"] == ["I opened an expired review link"]
        body = json.dumps({"answer": "Ask the project owner to replace the link.", "source_ids": [citation]})
        return httpx.Response(
            200, json={"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": body}]}}]}
        )

    monkeypatch.setattr(
        main, "Gemini", lambda key, model: Gemini(key, model, transport=httpx.MockTransport(respond))
    )
    with TestClient(
        main.create_app(settings_for(tmp_path, "test-gemini-key")), headers={"X-Split-Request": "1"}
    ) as client:
        answer = client.post(
            "/api/help/ask",
            json={
                "question": "My review link expired, email someone@example.com",
                "history": ["I opened an expired review link"],
            },
        ).json()
        assert answer["mode"] == mode
        assert answer["sources"][0]["url"] == "/help#expired-link"
        assert all("made-up" not in item["url"] for item in answer["sources"])


def test_secret_and_rate_limits(tmp_path):
    with TestClient(main.create_app(settings_for(tmp_path)), headers={"X-Split-Request": "1"}) as client:
        response = client.post("/api/help/ask", json={"question": "My wallet key is S" + "A" * 55})
        assert response.status_code == 422
        assert response.json()["code"] == "sensitive_question"
        for _ in range(9):
            assert (
                client.post("/api/help/ask", json={"question": "Where can I verify my receipt?"}).status_code
                == 200
            )
        assert client.post("/api/help/ask", json={"question": "Where can I verify my receipt?"}).status_code == 429
