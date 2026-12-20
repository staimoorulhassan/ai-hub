from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "studio_records",
        sa.Column("kind", sa.String(32), primary_key=True),
        sa.Column("id", sa.String(128), primary_key=True),
        sa.Column("data", JSONB, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    lock = op.create_table("studio_policy_lock", sa.Column("id", sa.String(16), primary_key=True))
    op.bulk_insert(lock, [{"id": "policy"}])


def downgrade():
    op.drop_table("studio_policy_lock")
    op.drop_table("studio_records")
