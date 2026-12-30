from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import Depends, FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.security import APIKeyCookie
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.templating import Jinja2Templates
from pathlib import Path
from pydantic import BaseModel, Field
from sqlalchemy.exc import OperationalError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from qh_studio.api import allocations, jobs, operations, reporting, reviews, tools, workspace
from qh_studio.api.catalog import router as catalog_router
from qh_studio.catalog import service as catalog
from qh_studio.config import Settings
from qh_studio.db import Database
from qh_studio.errors import StudioError
from qh_studio.identity import service as identity
from qh_studio.reporting import audit
from qh_studio.tasks import service as tasks


class Credentials(BaseModel):
    username: str = Field(min_length=1, max_length=128)
    password: str = Field(min_length=1, max_length=256)


class Revoke(BaseModel):
    username: str


def transaction(request: Request):
    write = request.method in {"POST", "PUT", "PATCH", "DELETE"}
    with request.app.state.db.transaction(write=write) as connection:
        yield connection


session_cookie = APIKeyCookie(name="studio_session", scheme_name="session", auto_error=False)


def current_actor(request: Request, token=Depends(session_cookie),
                  connection=Depends(transaction, scope="function")):
    actor = identity.authenticate(connection, token)
    request.state.actor = actor["id"]
    return actor


def create_app(settings=None):
    settings = settings or Settings.from_env()
    database = Database(settings.database_url)

    @asynccontextmanager
    async def lifespan(app):
        settings.asset_dir.mkdir(parents=True, exist_ok=True)
        with database.transaction(write=True) as connection:
            identity.seed(connection)
            catalog.seed(connection)
            tasks.seed(connection)
        yield
        database.engine.dispose()

    app = FastAPI(title="QH AI Studio", version="0.1.0", lifespan=lifespan)
    app.state.db = database
    app.state.settings = settings
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(settings.allowed_hosts))

    @app.middleware("http")
    async def request_context(request, call_next):
        request.state.correlation = str(uuid4())
        token = audit.correlation.set(request.state.correlation)
        try:
            if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
                origin = request.headers.get("origin")
                if origin and origin != f"{request.url.scheme}://{request.headers.get('host')}":
                    return error(request, 403, "invalid_origin", "Origin is not permitted")
            result = await call_next(request)
            result.headers["X-Correlation-ID"] = request.state.correlation
            result.headers["Cache-Control"] = "no-store"
            return result
        finally:
            audit.correlation.reset(token)

    def error(request, status, code, message):
        return JSONResponse(
            status_code=status,
            content={"code": code, "message": message, "correlation_id": request.state.correlation},
        )

    @app.exception_handler(StudioError)
    def studio_error(request, exc):
        actor = getattr(request.state, "actor", None)
        if actor and exc.status in {403, 404, 409, 422}:
            with database.transaction(write=True) as connection:
                route = request.scope.get("route")
                audit.record(connection, actor, f"{request.method} {getattr(route, 'path', '')}", exc.code, outcome="denied")
        return error(request, exc.status, exc.code, str(exc))

    @app.exception_handler(RequestValidationError)
    def validation_error(request, exc):
        return error(request, 422, "invalid_input", "Request validation failed")

    @app.exception_handler(OperationalError)
    def unavailable(request, exc):
        return error(request, 503, "database_unavailable", "Required database is unavailable")

    templates = Jinja2Templates(directory=Path(__file__).with_name("templates"))

    @app.api_route("/", methods=["GET", "HEAD"], response_class=HTMLResponse, include_in_schema=False)
    def studio(request: Request):
        return templates.TemplateResponse(request, "studio.html")

    @app.post("/v1/mock/login")
    def login(payload: Credentials, response: Response, connection=Depends(transaction, scope="function")):
        fallback = None if settings.public_deploy else settings.fixture_password
        token = identity.login(connection, payload.username, payload.password, fallback)
        response.set_cookie("studio_session", token, secure=settings.public_deploy, httponly=True, samesite="strict", max_age=28800)
        return {"username": payload.username, "mode": "mock"}

    @app.get("/v1/me")
    def me(actor=Depends(current_actor, scope="function")):
        return actor

    @app.post("/v1/sessions/revoke")
    def revoke(payload: Revoke, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        identity.revoke(connection, actor, payload.username)
        return {"revoked": True}

    @app.get("/v1/tasks")
    def list_tasks(actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return tasks.visible(connection, actor)

    @app.get("/v1/tasks/{id}")
    def task(id: str, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return tasks.task_for(connection, actor, id)

    @app.post("/v1/task-sync")
    def sync_task(payload: tasks.TaskSync, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return tasks.sync(connection, actor, payload)

    catalog_router(app, current_actor, transaction)
    allocations.router(app, current_actor, transaction)
    jobs.router(app, current_actor, transaction)
    operations.router(app, current_actor, transaction)
    reporting.router(app, current_actor, transaction)
    reviews.router(app, current_actor, transaction)
    tools.router(app, current_actor, transaction)
    workspace.router(app, current_actor, transaction, session_cookie)
    return app


def main():
    import uvicorn

    settings = Settings.from_env()
    uvicorn.run(create_app(settings), host=settings.host, port=8000)


if __name__ == "__main__":
    main()
