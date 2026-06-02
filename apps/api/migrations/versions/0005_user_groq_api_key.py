"""Per-user BYOK Groq API key

Adds ``users.groq_api_key`` so a user can supply their own Groq API key, which
overrides the server-wide ``GROQ_API_KEY`` for their AI features.

Revision ID: 0005_user_groq_api_key
Revises: 0004_auth0_api_tokens
Create Date: 2026-05-30
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0005_user_groq_api_key"
down_revision: Union[str, None] = "0004_auth0_api_tokens"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    user_cols = {c["name"] for c in insp.get_columns("users")}
    if "groq_api_key" not in user_cols:
        op.add_column("users", sa.Column("groq_api_key", sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "groq_api_key")
