import secrets
from datetime import timedelta

from fastapi import APIRouter, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from app.api.dependencies import account_for, client_ip, cookie_name, runtime
from app.core.errors import AppError, missing
from app.core.security import check_password, fingerprint, now, passwords
from app.data.tables import Account, LoginSession
from app.domain.projects import identifier, sample_project
from app.domain.schemas import Credentials, Registration

router = APIRouter(prefix="/api/session", tags=["session"])


def public_account(account):
    if not account:
        return None
    return {"name": account.name, "email": account.email, "demo": account.demo}


def set_session(db, context, request, response, account):
    settings = context.settings
    hours = 4 if account.demo else settings.session_hours
    name = cookie_name(settings)
    old = request.cookies.get(name)
    if old:
        db.execute(delete(LoginSession).where(LoginSession.digest == fingerprint(old)))
    token = secrets.token_urlsafe(32)
    db.add(
        LoginSession(digest=fingerprint(token), account_id=account.id, expires_at=now() + timedelta(hours=hours))
    )
    response.set_cookie(
        name, token, max_age=hours * 3600, secure=settings.production, httponly=True, samesite="lax"
    )
    return {"account": public_account(account)}


@router.get("")
def get_session(request: Request):
    context = runtime(request)
    return {
        "account": public_account(account_for(request, context)),
        "demoEnabled": context.settings.demo_enabled,
        "signupEnabled": context.settings.enable_signup,
    }


@router.post("/register", status_code=201)
def register(body: Registration, request: Request, response: Response):
    context = runtime(request)
    if not context.settings.enable_signup:
        raise missing()
    context.limits.check("auth", client_ip(request))
    account = Account(
        id=identifier(),
        name=body.name,
        email=body.email.casefold(),
        password_hash=passwords.hash(body.password),
        demo=False,
        created_at=now(),
    )
    try:
        with context.db.session(write=True) as db:
            db.add(account)
            db.flush()
            return set_session(db, context, request, response, account)
    except IntegrityError:
        raise AppError(
            "registration_unavailable", "This address cannot be registered. Try signing in.", 409
        ) from None


@router.post("/login")
def login(body: Credentials, request: Request, response: Response):
    context = runtime(request)
    email = body.email.casefold()
    context.limits.check("auth", client_ip(request))
    context.limits.check("auth", f"email:{email}")
    with context.db.session() as db:
        account = db.scalar(select(Account).where(Account.email == email))
    if not check_password(account.password_hash if account else None, body.password):
        raise AppError("invalid_credentials", "That email and password did not match.", 401)
    with context.db.session(write=True) as db:
        return set_session(db, context, request, response, account)


@router.post("/demo", status_code=201)
def demo(request: Request, response: Response):
    context = runtime(request)
    if not context.settings.demo_enabled:
        raise missing()
    existing = account_for(request, context)
    if existing:
        return {"account": public_account(existing)}
    context.limits.check("demo", client_ip(request))
    account = Account(id=identifier(), name="Demo workspace", demo=True, created_at=now())
    with context.db.session(write=True) as db:
        db.add(account)
        db.flush()
        sample_project(db, account, context.vault, context.settings.link_days)
        return set_session(db, context, request, response, account)


@router.post("/logout", status_code=204)
def logout(request: Request):
    context = runtime(request)
    name = cookie_name(context.settings)
    token = request.cookies.get(name)
    if token:
        with context.db.session(write=True) as db:
            db.execute(delete(LoginSession).where(LoginSession.digest == fingerprint(token)))
    response = Response(status_code=204)
    response.delete_cookie(name, secure=context.settings.production, httponly=True, samesite="lax")
    return response
