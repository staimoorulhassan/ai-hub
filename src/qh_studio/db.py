from contextlib import contextmanager
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import Column, DateTime, MetaData, String, Table, create_engine, insert, select, update
from sqlalchemy.dialects.postgresql import JSONB


metadata = MetaData()
records = Table(
    "studio_records",
    metadata,
    Column("kind", String(32), primary_key=True),
    Column("id", String(128), primary_key=True),
    Column("data", JSONB, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
)
policy = Table("studio_policy_lock", metadata, Column("id", String(16), primary_key=True))


def now():
    return datetime.now(UTC)


def identifier():
    return str(uuid4())


class Database:
    def __init__(self, url):
        self.engine = create_engine(url, pool_pre_ping=True)

    @contextmanager
    def transaction(self, *, write=False):
        with self.engine.begin() as connection:
            if write:
                connection.execute(select(policy.c.id).where(policy.c.id == "policy").with_for_update()).scalar_one()
            yield connection


def get(connection, kind, key):
    return connection.execute(
        select(records.c.data).where(records.c.kind == kind, records.c.id == key)
    ).scalar_one_or_none()


def list_records(connection, kind):
    return list(connection.execute(
        select(records.c.data).where(records.c.kind == kind).order_by(records.c.created_at, records.c.id)
    ).scalars())


def add(connection, kind, data, *, key=None):
    key = key or identifier()
    record = {**data, "id": key}
    connection.execute(insert(records).values(kind=kind, id=key, data=record, created_at=now()))
    return record


def replace(connection, kind, record):
    connection.execute(update(records).where(
        records.c.kind == kind, records.c.id == record["id"]
    ).values(data=record))
    return record
