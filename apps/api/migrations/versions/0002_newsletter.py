"""newsletter preferences + send log

Adds the daily-email opt-in (`newsletter_prefs`) and the per-local-day send
idempotency log (`newsletter_sends`).

Revision ID: 0002_newsletter
Revises: 0001_initial
Create Date: 2026-05-29
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision: str = "0002_newsletter"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Idempotent: the baseline 0001 migration runs metadata.create_all, which on a
    # fresh DB already materializes these tables. Guard so this revision is a no-op
    # there, while still applying to DBs stamped at 0001 before newsletter existed.
    insp = sa.inspect(op.get_bind())
    tables = set(insp.get_table_names())

    if "newsletter_prefs" not in tables:
        op.create_table(
            "newsletter_prefs",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", UUID(as_uuid=True), nullable=False),
            sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("send_hour", sa.Integer(), nullable=False, server_default="7"),
            sa.Column("timezone", sa.String(length=50), nullable=False, server_default="UTC"),
            sa.Column("unsubscribe_token", sa.String(length=64), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_newsletter_prefs_user_id", "newsletter_prefs", ["user_id"], unique=True)
        op.create_index(
            "ix_newsletter_prefs_unsubscribe_token", "newsletter_prefs", ["unsubscribe_token"], unique=True
        )

    if "newsletter_sends" not in tables:
        op.create_table(
            "newsletter_sends",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", UUID(as_uuid=True), nullable=False),
            sa.Column("send_date", sa.Date(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.UniqueConstraint("user_id", "send_date", name="uq_newsletter_send_user_day"),
        )
        op.create_index("ix_newsletter_sends_user_id", "newsletter_sends", ["user_id"])
        op.create_index("ix_newsletter_sends_send_date", "newsletter_sends", ["send_date"])


def downgrade() -> None:
    op.drop_index("ix_newsletter_sends_send_date", table_name="newsletter_sends")
    op.drop_index("ix_newsletter_sends_user_id", table_name="newsletter_sends")
    op.drop_table("newsletter_sends")
    op.drop_index("ix_newsletter_prefs_unsubscribe_token", table_name="newsletter_prefs")
    op.drop_index("ix_newsletter_prefs_user_id", table_name="newsletter_prefs")
    op.drop_table("newsletter_prefs")
