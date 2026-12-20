from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        CREATE UNIQUE INDEX studio_task_source_id ON studio_records ((data->>'source_id'))
        WHERE kind = 'task'
    """)
    op.execute("""
        CREATE FUNCTION studio_protect_audit() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF OLD.kind = 'audit' THEN
                RAISE EXCEPTION 'Audit events are append-only';
            END IF;
            IF TG_OP = 'DELETE' THEN
                RETURN OLD;
            END IF;
            RETURN NEW;
        END;
        $$
    """)
    op.execute("""
        CREATE TRIGGER studio_audit_append_only BEFORE UPDATE OR DELETE ON studio_records
        FOR EACH ROW EXECUTE FUNCTION studio_protect_audit()
    """)


def downgrade():
    op.execute("DROP TRIGGER studio_audit_append_only ON studio_records")
    op.execute("DROP FUNCTION studio_protect_audit()")
    op.drop_index("studio_task_source_id", table_name="studio_records")
