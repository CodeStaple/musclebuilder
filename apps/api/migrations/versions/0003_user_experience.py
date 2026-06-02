"""add users.experience

Stores the user's self-reported training experience (beginner/intermediate/
advanced) captured during the AI onboarding flow.

Revision ID: 0003_user_experience
Revises: 0002_newsletter
Create Date: 2026-05-29
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003_user_experience"
down_revision: Union[str, None] = "0002_newsletter"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Idempotent: baseline 0001 create_all already adds this column on a fresh DB.
    insp = sa.inspect(op.get_bind())
    cols = {c["name"] for c in insp.get_columns("users")}
    if "experience" not in cols:
        op.add_column("users", sa.Column("experience", sa.String(length=20), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "experience")
