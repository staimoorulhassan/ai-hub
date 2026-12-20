from qh_studio.db import add, get, list_records
from qh_studio.reporting.finance import subscriptions


def refresh(connection):
    for item in subscriptions(connection):
        if item["days_to_renewal"] <= 30:
            key = f"{item['id']}:{item['renewal_date']}"
            if not get(connection, "alert", key):
                add(connection, "alert", {"subscription": item["id"], "kind": "renewal_due",
                                         "renewal_date": item["renewal_date"], "state": "unread"}, key=key)


def visible(connection):
    return list_records(connection, "alert")
