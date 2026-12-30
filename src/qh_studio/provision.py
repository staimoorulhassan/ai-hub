"""Initialize individual credentials once. Run only from the server console."""
from secrets import token_urlsafe
import sys

from qh_studio.config import Settings
from qh_studio.db import Database, get, list_records
from qh_studio.identity.service import revoke, set_password


def main():
    settings = Settings.from_env()
    if not settings.public_deploy or sys.stdout.isatty():
        raise SystemExit("Use public deployment mode and redirect output to a private file")
    db = Database(settings.database_url)
    with db.transaction(write=True) as connection:
        head = get(connection, "user", "taimur")
        for user in list_records(connection, "user"):
            name = user["id"]
            if get(connection, "credential", name):
                continue
            password = token_urlsafe(24)
            set_password(connection, name, password)
            revoke(connection, head, name)
            print(name, password, flush=True)


if __name__ == "__main__":
    main()
