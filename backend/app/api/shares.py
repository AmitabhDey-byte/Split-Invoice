from fastapi import APIRouter, Request

from app.api.dependencies import ShareToken, client_ip, runtime
from app.domain.payments import settle
from app.domain.projects import approve, resolve_link
from app.domain.schemas import Revision
from app.domain.views import share_view

router = APIRouter(prefix="/api/share", tags=["milestone links"])


@router.get("")
def get_link(request: Request, token: ShareToken):
    context = runtime(request)
    with context.db.session() as db:
        return share_view(*resolve_link(db, context.vault, token), context.settings.demo_enabled)


@router.post("/approve")
def approve_link(body: Revision, request: Request, token: ShareToken):
    context = runtime(request)
    with context.db.session(write=True) as db:
        project, row, access = resolve_link(db, context.vault, token, lock=True)
        approve(db, project, row, access, body.version)
        return share_view(project, row, access, context.settings.demo_enabled)


@router.post("/pay")
def pay_link(body: Revision, request: Request, token: ShareToken):
    context = runtime(request)
    context.limits.check("pay", client_ip(request))
    return settle(context, token, body.version)
