from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from qh_studio.db import list_records, now


def summary(connection):
    currencies = defaultdict(lambda: {"invoiced": Decimal(0), "observed": Decimal(0)})
    for row in list_records(connection, "invoice"):
        currencies[row["currency"]]["invoiced"] += Decimal(row["amount"])
    unknown = 0
    for row in list_records(connection, "reservation"):
        if row["state"] == "settled":
            currencies[row["currency"]]["observed"] += Decimal(row["price"]) * row["amount"]
    for job in list_records(connection, "job"):
        unknown += job["billing"] == "pending"
    return {
        "synthetic": True, "unknown_jobs": unknown,
        "currencies": {currency: {**totals, "variance": totals["invoiced"] - totals["observed"]}
                       for currency, totals in currencies.items()},
    }


def subscriptions(connection):
    today = now().date()
    current_period = today.replace(day=1)
    last_closed_period = (current_period - timedelta(days=1)).strftime("%Y-%m")
    snapshots = list_records(connection, "usage_snapshot")
    result = []
    for subscription in list_records(connection, "subscription"):
        latest = max((row for row in snapshots if row["subscription"] == subscription["id"]),
                     key=lambda row: row["period"], default=None)
        coverage = latest["coverage"] if latest else "unknown"
        is_current = latest and latest["period"] == last_closed_period
        if not is_current or coverage != "complete":
            idle_status = "unknown"
        elif Decimal(latest["observed_amount"]) == 0:
            idle_status = "idle_candidate"
        else:
            idle_status = "observed_usage"
        result.append({
            **subscription,
            "days_to_renewal": (date.fromisoformat(subscription["renewal_date"]) - today).days,
            "usage_coverage": coverage,
            "usage_period": latest["period"] if latest else None,
            "observed_amount": Decimal(latest["observed_amount"]) if latest else None,
            "last_activity": latest["last_activity"] if latest else None,
            "idle_status": idle_status,
        })
    return result
