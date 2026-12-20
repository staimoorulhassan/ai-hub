from decimal import Decimal

from qh_studio.catalog.service import available
from qh_studio.db import get
from qh_studio.ledger.service import balances


def recommend(connection, actor, task, modality, input_class, maximum_price=None):
    remaining_attempts = sum(item["available"] for item in balances(connection, actor, task))
    suggestions = []
    excluded = []

    if not task["active"]:
        return {
            "task_id": task["id"], "modality": modality, "input_class": input_class,
            "suggestions": [], "excluded": [{"model_id": None, "reasons": ["The task is inactive"]}],
            "side_effects": False,
        }

    for model_id in task["models"]:
        model = get(connection, "model", model_id)
        if model is None:
            continue
        reasons = []
        if model["modality"] != modality:
            reasons.append("The model does not support the requested modality")
        if input_class not in model.get("data_classes", ["public", "synthetic"]):
            reasons.append("The model policy does not allow this input class")
        current = available(connection, model_id)
        if current is None:
            reasons.append("The connection, availability, or price is not verified")
        if remaining_attempts < 1:
            reasons.append("No approved attempt remains for this task scope")

        price = Decimal(model["price"]) if model.get("price") is not None else None
        if price is not None and maximum_price is not None and price > maximum_price:
            reasons.append("The estimated cost exceeds the requested per-attempt ceiling")

        if reasons:
            excluded.append({"model_id": model_id, "reasons": reasons})
            continue

        suggestions.append({
            "model_id": model_id,
            "estimated_cost": price,
            "currency": model["currency"],
            "unit": model["unit"],
            "remaining_attempts": remaining_attempts,
            "explanation": [
                f"The task allowlist includes this {modality} model",
                f"The model policy permits {input_class} inputs",
                "The fixture connection is active and has a known price",
                "At least one approved attempt remains in this task scope",
            ],
        })

    suggestions.sort(key=lambda item: (item["estimated_cost"], item["model_id"]))
    return {
        "task_id": task["id"],
        "modality": modality,
        "input_class": input_class,
        "suggestions": suggestions,
        "excluded": excluded,
        "side_effects": False,
    }
