from datetime import timedelta
from uuid import uuid4

from sqlalchemy import func, select
from stellar_sdk import Keypair

from app.core.errors import AppError, missing
from app.core.security import aware, now
from app.data.tables import Activity, Milestone, Project, ShareLink
from app.domain.schemas import ProjectInput

ASSET = "SPLITUSD"

EXAMPLE = {
    "title": "Orbit launch film",
    "client": "Orbit Labs",
    "description": "A launch film for Orbit Labs, from concept and production to final delivery.",
    "members": [
        {"name": "Maya Chen", "role": "Producer"},
        {"name": "Arjun Rao", "role": "Motion Designer"},
        {"name": "Sofia Diaz", "role": "Sound Designer"},
    ],
    "milestones": [
        {
            "title": "Production deposit",
            "note": "Kickoff and pre-production",
            "days": 7,
            "amounts": [600, 250, 150],
        },
        {"title": "Final delivery", "note": "Final cut and source files", "days": 14, "amounts": [250, 500, 250]},
    ],
}


def identifier():
    return str(uuid4())


def cents(amounts):
    return [int(value * 100) for value in amounts]


def state(row):
    if row.receipt:
        return "paid"
    if row.pending:
        return "processing"
    return "ready" if len(row.approvals) == len(row.amounts) else "review"


def log(db, row, kind, label):
    db.add(Activity(id=identifier(), project_id=row.id, kind=kind, label=label, at=now()))


def milestones(db, project):
    return db.scalars(
        select(Milestone).where(Milestone.project_id == project.id).order_by(Milestone.position)
    ).all()


def links(db, row):
    return db.scalars(select(ShareLink).where(ShareLink.milestone_id == row.id).order_by(ShareLink.member)).all()


def owner_project(db, account_id, project_id, lock=False):
    query = select(Project).where(Project.id == project_id, Project.account_id == account_id)
    result = db.scalar(query.with_for_update() if lock else query)
    if not result:
        raise missing()
    return result


def milestone_in(db, project, milestone_id):
    row = db.get(Milestone, milestone_id)
    if not row or row.project_id != project.id:
        raise missing()
    return row


def resolve_link(db, vault, token, lock=False):
    link_id = vault.link_id(token)
    access = db.get(ShareLink, link_id) if link_id else None
    if not access or aware(access.expires_at) <= now():
        raise missing()
    milestone = db.get(Milestone, access.milestone_id)
    query = select(Project).where(Project.id == milestone.project_id)
    project = db.scalar(query.with_for_update() if lock else query)
    if lock:
        db.refresh(milestone)
        active = db.get(ShareLink, link_id, populate_existing=True)
        if not active or aware(active.expires_at) <= now():
            raise missing()
    return project, milestone, access


def provision_links(db, row, days):
    db.add_all(
        [
            ShareLink(id=identifier(), milestone_id=row.id, member=index, expires_at=now() + timedelta(days=days))
            for index in range(-1, len(row.amounts))
        ]
    )


def rotate_links(db, project, row, days):
    for access in links(db, row):
        db.delete(access)
    db.flush()
    provision_links(db, row, days)
    log(db, project, "links", f"{row.title} links replaced")


def create(db, account, vault, payload, days, sample=False, legacy=None):
    count = db.scalar(select(func.count(Project.id)).where(Project.account_id == account.id))
    if count >= (8 if account.demo else 100):
        raise AppError("project_limit", "This workspace has reached its project limit.", 409)
    db_keys = (
        {"payer": legacy["payer"], "issuer": legacy["issuer"], "recipients": legacy["walletSeeds"]}
        if legacy
        else {
            "payer": Keypair.random().secret,
            "issuer": Keypair.random().secret,
            "recipients": [Keypair.random().secret for _ in payload.members],
        }
    )
    members = [
        {**person.model_dump(), "id": identifier(), "wallet": Keypair.from_secret(seed).public_key}
        for person, seed in zip(payload.members, db_keys["recipients"], strict=True)
    ]
    project = Project(
        id=legacy["id"] if legacy else identifier(),
        account_id=account.id,
        title=payload.title,
        client=payload.client,
        description=payload.description,
        members=members,
        wallet_keys=vault.pack(db_keys),
        created_at=now(),
    )
    db.add(project)
    db.flush()
    if not legacy:
        log(db, project, "created", "Payment plan created")
    for idx, item in enumerate(payload.milestones):
        old = legacy["milestones"][idx] if legacy else {}
        row = Milestone(
            id=old.get("id", identifier()),
            project_id=project.id,
            position=idx,
            title=item.title,
            note=item.note,
            due=item.due.isoformat(),
            amounts=cents(item.amounts),
            version=old.get("version", 1),
            approvals=old.get("approvals", [0] if sample and idx == 0 else []),
            receipt=old.get("receipt"),
            pending=old.get("pending"),
        )
        db.add(row)
        db.flush()
        provision_links(db, row, days)
    if sample:
        log(db, project, "approved", "Maya Chen approved Production deposit")
    return project


def sample_project(db, account, vault, days):
    rows = []
    for source in EXAMPLE["milestones"]:
        row = source.copy()
        row["due"] = (now() + timedelta(days=row.pop("days"))).date()
        rows.append(row)
    return create(
        db, account, vault, ProjectInput.model_validate({**EXAMPLE, "milestones": rows}), days, sample=True
    )


def check_revision(row, revision):
    if row.version != revision:
        raise AppError("stale_revision", "The split changed. Review the current revision before continuing.", 409)


def update_split(db, project, row, body):
    check_revision(row, body.version)
    if row.pending or row.receipt:
        raise AppError("payment_locked", "The submitted payment locks this split.", 409)
    replacement = cents(body.amounts)
    if len(replacement) != len(row.amounts) or sum(replacement) != sum(row.amounts):
        raise AppError(
            "invalid_split", "Give each collaborator a share and keep the original milestone total.", 422
        )
    if replacement == row.amounts:
        return
    row.amounts = replacement
    row.approvals = []
    row.version += 1
    log(db, project, "edited", f"{row.title} updated · approvals cleared")


def approve(db, project, row, access, version):
    check_revision(row, version)
    if access.member < 0:
        raise AppError("review_required", "Open your individual review link.", 403)
    if row.pending or row.receipt or access.member in row.approvals:
        return
    row.approvals = [*row.approvals, access.member]
    log(db, project, "approved", f"{project.members[access.member]['name']} approved {row.title}")
