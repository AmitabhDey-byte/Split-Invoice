import argparse
import json
from datetime import datetime
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select

from app.core.config import Settings, load_key
from app.core.security import Secrets
from app.data.database import Database
from app.data.tables import Account, Activity, Base, Project
from app.domain.projects import create
from app.domain.schemas import ProjectInput


def payload_for(item):
    return ProjectInput.model_validate(
        {
            "title": item["title"],
            "client": item["client"],
            "description": item["description"],
            "members": [{field: row[field] for field in ("name", "role")} for row in item["members"]],
            "milestones": [
                {
                    **{field: row[field] for field in ("title", "note", "due")},
                    "amounts": [Decimal(value) / 100 for value in row["amounts"]],
                }
                for row in item["milestones"]
            ],
        }
    )


def main():
    cli = argparse.ArgumentParser(description="Import projects from the local JavaScript prototype.")
    cli.add_argument("file", type=Path)
    cli.add_argument("--owner", required=True)
    args = cli.parse_args()
    settings = Settings()
    if settings.production or settings.db_url.get_backend_name() != "sqlite":
        cli.error("This import is restricted to a local SQLite workspace.")
    rows = json.loads(args.file.read_text(encoding="utf-8-sig"))
    vault = Secrets(load_key(settings))
    database = Database(settings.db_url)
    Base.metadata.create_all(database.engine)
    imported = 0
    with database.session(write=True) as db:
        account = db.scalar(select(Account).where(Account.email == args.owner.casefold()))
        if not account:
            cli.error("Create the receiving workspace account before importing.")
        for row in rows:
            if db.get(Project, row["id"]):
                continue
            project = create(db, account, vault, payload_for(row), settings.link_days, legacy=row)
            for activity in row["activity"]:
                db.add(
                    Activity(
                        id=activity["id"],
                        project_id=project.id,
                        kind=activity["kind"],
                        label=activity["label"],
                        at=datetime.fromisoformat(activity["at"]),
                    )
                )
            imported += 1
    print(f"Imported {imported} project(s).")


if __name__ == "__main__":
    main()
