from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import select

from app.core.errors import AppError, missing
from app.core.security import fingerprint, now
from app.data.tables import Account, LoginSession


def runtime(request: Request):
    return request.app.state.runtime


def client_ip(request):
    return request.client.host if request.client else "unknown"


def cookie_name(settings):
    return "__Host-split_session" if settings.production else "split_session"


def account_for(request, context):
    token = request.cookies.get(cookie_name(context.settings), "")
    if len(token) != 43:
        return None
    with context.db.session() as db:
        return db.scalar(
            select(Account)
            .join(LoginSession)
            .where(
                LoginSession.digest == fingerprint(token),
                LoginSession.expires_at > now(),
            )
        )


def require_account(request: Request):
    context = runtime(request)
    account = account_for(request, context)
    if not account:
        raise AppError("authentication_required", "Sign in to open the workspace.", 401)
    return account


def share_token(request: Request):
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or len(token) != 101:
        raise missing()
    return token


SignedIn = Annotated[Account, Depends(require_account)]
ShareToken = Annotated[str, Depends(share_token)]
