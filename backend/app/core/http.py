import re
from uuid import uuid4

from starlette.concurrency import run_in_threadpool
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

from app.core.errors import AppError

CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; "
    "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
)


class SecurityMiddleware:
    def __init__(self, app, settings):
        self.app = app
        self.settings = settings

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        request_id = uuid4().hex
        scope.setdefault("state", {})["request_id"] = request_id
        api = scope["path"] == "/api" or scope["path"].startswith("/api/")

        async def headers(message):
            if message["type"] == "http.response.start":
                values = MutableHeaders(scope=message)
                values["x-request-id"] = request_id
                values["x-content-type-options"] = "nosniff"
                values["x-frame-options"] = "DENY"
                values["referrer-policy"] = "no-referrer"
                values["permissions-policy"] = "camera=(), microphone=(), geolocation=()"
                values["content-security-policy"] = CSP
                if self.settings.production:
                    values["strict-transport-security"] = "max-age=31536000"
                if api:
                    values["cache-control"] = "no-store"
            await send(message)

        try:
            if api:
                receive = await self.guard(scope, receive)
            await self.app(scope, receive, headers)
        except AppError as error:
            response = JSONResponse(
                {"error": str(error), "code": error.code, "requestId": request_id}, error.status
            )
            await response(scope, receive, headers)

    async def guard(self, scope, receive):
        request = Headers(scope=scope)
        method = scope["method"]
        context = scope["app"].state.runtime
        identity = (scope.get("client") or ("unknown",))[0]
        if scope["path"] not in {"/api/health/live", "/api/health/ready"}:
            await run_in_threadpool(
                context.limits.check, "read" if method in {"GET", "HEAD"} else "write", identity
            )
        if method in {"GET", "HEAD", "OPTIONS"}:
            return receive
        if request.get("x-split-request") != "1" or request.get("sec-fetch-site") == "cross-site":
            raise AppError("request_origin", "This request is not authorized.", 403)
        origin = request.get("origin")
        if origin and origin not in self.settings.origins:
            raise AppError("request_origin", "This request is not authorized.", 403)

        chunks = []
        size = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return receive
            chunk = message.get("body", b"")
            size += len(chunk)
            if size > 16_384:
                raise AppError("payload_too_large", "The request is too large.", 413)
            chunks.append(chunk)
            if not message.get("more_body"):
                break
        if size and not re.match(r"^application/json(?:;|$)", request.get("content-type", ""), re.I):
            raise AppError("content_type", "Send request data as JSON.", 415)

        async def replay():
            nonlocal chunks
            if chunks is not None:
                body = b"".join(chunks)
                chunks = None
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()

        return replay
