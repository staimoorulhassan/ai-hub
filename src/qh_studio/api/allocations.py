from pydantic import AwareDatetime, Field
from fastapi import APIRouter, Depends

from qh_studio.api.catalog import Payload
from qh_studio.db import list_records
from qh_studio.ledger import service
from qh_studio.tasks.service import task_for
from qh_studio.errors import require


class AllocationProposal(Payload):
    user: str
    amount: int = Field(gt=0, le=250)
    expires_at: AwareDatetime


def router(app, current_actor, transaction):
    routes = APIRouter(prefix="/v1", tags=["allocations"])

    @routes.post("/tasks/{id}/allocation-proposals", status_code=201)
    def allocation(id: str, payload: AllocationProposal, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return service.propose(connection, actor, task_for(connection, actor, id), payload, "allocation")

    @routes.post("/tasks/{id}/extra-credit-requests", status_code=201)
    def extra(id: str, payload: AllocationProposal, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return service.propose(connection, actor, task_for(connection, actor, id), payload, "extra_credit")

    @routes.get("/tasks/{id}/balances")
    def balances(id: str, actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        return service.balances(connection, actor, task_for(connection, actor, id))

    @routes.get("/ledger")
    def ledger(actor=Depends(current_actor, scope="function"), connection=Depends(transaction, scope="function")):
        require(actor["role"] in {"finance", "head"})
        return list_records(connection, "ledger")

    app.include_router(routes)
