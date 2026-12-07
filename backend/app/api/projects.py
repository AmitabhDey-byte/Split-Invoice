from fastapi import APIRouter, Request

from app.api.dependencies import SignedIn, runtime
from app.data.tables import Account
from app.domain.projects import create, milestone_in, owner_project, rotate_links, update_split
from app.domain.schemas import ProjectInput, SplitInput
from app.domain.views import owner_view, project_summaries

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("")
def projects(request: Request, account: SignedIn):
    context = runtime(request)
    with context.db.session() as db:
        return project_summaries(db, account.id)


@router.post("", status_code=201)
def new_project(body: ProjectInput, request: Request, account: SignedIn):
    context = runtime(request)
    with context.db.session(write=True) as db:
        owner = db.get(Account, account.id, with_for_update=True)
        row = create(db, owner, context.vault, body, context.settings.link_days)
        return owner_view(db, context.vault, row)


@router.get("/{project_id}")
def get_project(project_id: str, request: Request, account: SignedIn):
    context = runtime(request)
    with context.db.session() as db:
        return owner_view(db, context.vault, owner_project(db, account.id, project_id))


@router.patch("/{project_id}/milestones/{milestone_id}")
def edit_split(project_id: str, milestone_id: str, body: SplitInput, request: Request, account: SignedIn):
    context = runtime(request)
    with context.db.session(write=True) as db:
        project = owner_project(db, account.id, project_id, lock=True)
        update_split(db, project, milestone_in(db, project, milestone_id), body)
        return owner_view(db, context.vault, project)


@router.post("/{project_id}/milestones/{milestone_id}/rotate-links")
def replace_links(project_id: str, milestone_id: str, request: Request, account: SignedIn):
    context = runtime(request)
    with context.db.session(write=True) as db:
        project = owner_project(db, account.id, project_id, lock=True)
        rotate_links(db, project, milestone_in(db, project, milestone_id), context.settings.link_days)
        return owner_view(db, context.vault, project)
