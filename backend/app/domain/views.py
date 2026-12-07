from collections import defaultdict

from sqlalchemy import select

from app.core.security import aware
from app.data.tables import Activity, Milestone, Project
from app.domain.projects import links, milestones, state


def milestone_view(row):
    return {
        "id": row.id,
        "title": row.title,
        "note": row.note,
        "due": row.due,
        "amounts": row.amounts,
        "version": row.version,
        "approvals": row.approvals,
        "receipt": row.receipt,
        "status": state(row),
        "total": sum(row.amounts),
    }


def owner_view(db, vault, project):
    rows = []
    for row in milestones(db, project):
        checkout, *reviews = links(db, row)
        rows.append(
            {
                **milestone_view(row),
                "reviews": [vault.link(access.id) for access in reviews],
                "checkout": vault.link(checkout.id),
                "linksExpireAt": aware(checkout.expires_at).isoformat(),
            }
        )
    events = db.scalars(
        select(Activity).where(Activity.project_id == project.id).order_by(Activity.at.desc()).limit(100)
    )
    return {
        "id": project.id,
        "title": project.title,
        "client": project.client,
        "description": project.description,
        "members": project.members,
        "milestones": rows,
        "createdAt": aware(project.created_at).isoformat(),
        "activity": [
            {"id": item.id, "kind": item.kind, "label": item.label, "at": aware(item.at).isoformat()}
            for item in events
        ],
    }


def project_summaries(db, account_id):
    projects = db.scalars(
        select(Project).where(Project.account_id == account_id).order_by(Project.created_at.desc())
    ).all()
    if not projects:
        return []
    amounts = defaultdict(list)
    query = select(Milestone.project_id, Milestone.amounts, Milestone.receipt.is_not(None)).where(
        Milestone.project_id.in_([project.id for project in projects])
    )
    for project_id, split, paid in db.execute(query):
        amounts[project_id].append((sum(split), paid))
    return [summary(project, amounts[project.id]) for project in projects]


def summary(project, rows):
    return {
        "id": project.id,
        "title": project.title,
        "client": project.client,
        "description": project.description,
        "createdAt": aware(project.created_at).isoformat(),
        "total": sum(total for total, _ in rows),
        "settled": sum(total for total, paid in rows if paid),
        "paid": sum(paid for _, paid in rows),
        "count": len(rows),
    }


def share_view(project, row, access, demo_enabled):
    return {
        "title": project.title,
        "client": project.client,
        "members": project.members,
        "milestone": milestone_view(row),
        "mode": "review" if access.member >= 0 else "checkout",
        "member": access.member,
        "demoEnabled": demo_enabled,
    }
