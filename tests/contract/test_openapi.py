import json
from pathlib import Path

from qh_studio.app import create_app
from qh_studio.config import Settings


def test_contract_covers_every_mock_operation(tmp_path):
    contract_path = (Path(__file__).resolve().parents[2] / "specs" / "001-qh-ai-studio"
                     / "contracts" / "openapi.json")
    contract = json.loads(contract_path.read_text(encoding="utf-8"))
    settings = Settings("postgresql+psycopg://fixture@127.0.0.1/fixture", tmp_path, "fixture-contract")
    runtime = create_app(settings).openapi()
    documented = {(route, verb) for route, methods in contract["paths"].items()
                  for verb, operation in methods.items() if operation.get("x-implementation-status") != "planned"}
    active = {(route, verb) for route, methods in runtime["paths"].items() for verb in methods}
    assert documented == active
    for route, verb in active:
        published = contract["paths"][route][verb]
        actual = runtime["paths"][route][verb]
        for field in ("operationId", "security", "requestBody", "parameters"):
            assert published.get(field) == actual.get(field)
