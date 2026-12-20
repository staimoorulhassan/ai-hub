from qh_studio.errors import require
from qh_studio.ledger.service import balances
from qh_studio.reporting.finance import summary
from qh_studio.tasks.service import visible


def read(connection, actor, dashboard):
    if dashboard == "finance":
        require(actor["role"] in {"head", "finance"})
        return summary(connection)
    require(dashboard == "tasks", 404, "not_found", "Dashboard not found")
    return {"tasks": [{"task": task, "balances": balances(connection, actor, task)}
                      for task in visible(connection, actor)]}
