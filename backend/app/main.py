import logging
from contextlib import asynccontextmanager
from types import SimpleNamespace
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.staticfiles import StaticFiles

from app.api import accounts, help, projects, shares
from app.core.config import Settings, load_key
from app.core.errors import AppError
from app.core.http import SecurityMiddleware
from app.core.limits import Limits
from app.core.security import Secrets
from app.data.database import Database
from app.data.tables import Base
from app.domain.help.gemini import Gemini
from app.domain.stellar import Stellar

logger = logging.getLogger(__name__)
ROUTES = {
    "",
    "how-it-works",
    "security",
    "help",
    "about",
    "privacy",
    "terms",
    "contact",
    "workspace",
    "sign-in",
    "register",
    "review",
    "checkout",
}


def create_app(settings=None, stellar=None):
    settings = settings or Settings()
    database = Database(settings.db_url)

    @asynccontextmanager
    async def lifespan(app):
        vault = Secrets(load_key(settings))
        if not settings.production:
            Base.metadata.create_all(database.engine)
        gateway = stellar or Stellar()
        model = Gemini(settings.gemini_api_key, settings.gemini_model) if settings.gemini_api_key else None
        app.state.runtime = SimpleNamespace(
            db=database,
            vault=vault,
            settings=settings,
            limits=Limits(settings),
            stellar=gateway,
            gemini=model,
        )
        try:
            yield
        finally:
            if model:
                model.close()
            if not stellar:
                gateway.http.close()
            database.engine.dispose()

    app = FastAPI(
        title="SplitInvoice API",
        version="0.2.0",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None if settings.production else "/api/openapi.json",
    )
    hosts = [urlsplit(origin).hostname for origin in settings.origins if urlsplit(origin).hostname]
    if settings.health_host:
        hosts.append(settings.health_host)
    if settings.environment == "test":
        hosts.append("testserver")
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts)
    app.add_middleware(SecurityMiddleware, settings=settings)
    app.include_router(accounts.router)
    app.include_router(help.router)
    app.include_router(projects.router)
    app.include_router(shares.router)

    @app.exception_handler(AppError)
    async def domain_error(request, error):
        return failure(request, error.status, error.code, str(error))

    @app.exception_handler(RequestValidationError)
    async def invalid(request, error):
        first = error.errors()[0]
        field = " → ".join(str(part) for part in first["loc"] if part != "body")
        message = f"{field}: {first['msg']}" if field else first["msg"]
        return failure(request, 422, "invalid_input", message)

    @app.exception_handler(OperationalError)
    async def database_unavailable(request, error):
        logger.warning("Database unavailable (%s)", request.state.request_id)
        return failure(
            request, 503, "database_unavailable", "The workspace is temporarily unavailable. Try again shortly."
        )

    @app.exception_handler(Exception)
    async def unexpected(request, error):
        logger.error("Unhandled %s (%s)", type(error).__name__, request.state.request_id)
        return failure(
            request, 500, "internal_error", "Something went wrong. Try again or share the request ID with support."
        )

    @app.get("/api/health/live", tags=["health"])
    def live():
        return {"status": "ok", "release": settings.release_sha}

    @app.get("/api/health/ready", tags=["health"])
    def ready():
        with database.engine.connect() as connection:
            connection.execute(text("SELECT 1 FROM accounts LIMIT 1"))
        return {"status": "ready", "release": settings.release_sha}

    @app.get("/api/site-info", tags=["site"])
    def site_info():
        return {
            "operator": settings.legal_operator_name.strip() or None,
            "privacyEmail": settings.privacy_contact_email,
            "supportEmail": settings.support_contact_email or settings.privacy_contact_email,
        }

    assets = settings.dist_dir / "assets"
    app.mount("/assets", StaticFiles(directory=assets, check_dir=False), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def site(path: str, request: Request):
        if path == "api" or path.startswith("api/"):
            return failure(request, 404, "not_found", "This API route is unavailable.")
        if path in {"splitinvoice.svg", "night-valley.webp"} and (settings.dist_dir / path).is_file():
            media = "image/svg+xml" if path.endswith("svg") else "image/webp"
            return FileResponse(
                settings.dist_dir / path, media_type=media, headers={"Cache-Control": "public, max-age=3600"}
            )
        index = settings.dist_dir / "index.html"
        if not index.is_file():
            return failure(
                request, 503, "build_required", "Build the frontend with npm run build to serve this page."
            )
        known = path.strip("/") in ROUTES or (path.startswith("workspace/") and path.count("/") == 1)
        return FileResponse(index, status_code=200 if known else 404, headers={"Cache-Control": "no-cache"})

    return app


def failure(request, status, code, message):
    return JSONResponse(
        {"error": message, "code": code, "requestId": request.state.request_id},
        status,
        headers={"Cache-Control": "no-store", "X-Request-ID": request.state.request_id},
    )
