"""Auth0 identity + personal API tokens

Adds ``users.auth0_sub`` (the Auth0 subject) and relaxes ``users.password_hash``
to nullable, since Auth0 now owns credentials. Also creates the ``api_tokens``
table backing the external CRUD API.

Revision ID: 0004_auth0_api_tokens
Revises: 0003_user_experience
Create Date: 2026-05-30
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0004_auth0_api_tokens"
down_revision: Union[str, None] = "0003_user_experience"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)

    user_cols = {c["name"] for c in insp.get_columns("users")}
    if "auth0_sub" not in user_cols:
        op.add_column("users", sa.Column("auth0_sub", sa.String(length=255), nullable=True))
        op.create_index("ix_users_auth0_sub", "users", ["auth0_sub"], unique=True)

    # Auth0 users have no local password.
    op.alter_column("users", "password_hash", existing_type=sa.String(length=255), nullable=True)

    if "api_tokens" not in insp.get_table_names():
        op.create_table(
            "api_tokens",
            sa.Column("id", sa.dialects.postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", sa.dialects.postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column("name", sa.String(length=120), nullable=False),
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("prefix", sa.String(length=20), nullable=False),
            sa.Column("scopes", sa.dialects.postgresql.ARRAY(sa.String()), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_api_tokens_user_id", "api_tokens", ["user_id"])
        op.create_index("ix_api_tokens_token_hash", "api_tokens", ["token_hash"], unique=True)


def downgrade() -> None:
    op.drop_table("api_tokens")
    op.drop_index("ix_users_auth0_sub", table_name="users")
    op.drop_column("users", "auth0_sub")
    op.alter_column("users", "password_hash", existing_type=sa.String(length=255), nullable=False)
