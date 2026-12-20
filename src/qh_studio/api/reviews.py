from fastapi import APIRouter, Depends
from pydantic import Field
from typing import Literal

from qh_studio.api.catalog import Payload
from qh_studio.assets import review


class Submission(Payload):
    asset_id: str


class Review(Payload):
    decision: Literal["approved", "revision_requested", "rejected"]
    reason: str = Field(min_length=1, max_length=300)


def router(app, current_actor, transaction):
    routes = APIRouter(prefix="/v1", tags=["review"])

    @routes.post("/submissions", status_code=201)
    def submit(payload: Submission, actor=Depends(current_actor, scope="function"),
               connection=Depends(transaction, scope="function")):
        return review.submit(connection, actor, payload.asset_id)

    @routes.post("/submissions/{id}/reviews", status_code=201)
    def decide(id: str, payload: Review, actor=Depends(current_actor, scope="function"),
               connection=Depends(transaction, scope="function")):
        return review.decide(connection, actor, id, payload.decision, payload.reason)

    @routes.get("/submissions/{id}/export")
    def export(id: str, actor=Depends(current_actor, scope="function"),
               connection=Depends(transaction, scope="function")):
        return review.export(connection, actor, id)

    app.include_router(routes)
