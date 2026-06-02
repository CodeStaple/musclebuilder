"""initial schema (baseline)

Baseline migration. Reproduces the exact schema previously created at runtime
via ``Base.metadata.create_all`` so existing dev databases stay compatible.
Subsequent changes use ``alembic revision --autogenerate``.

Revision ID: 0001_initial
Revises:
Create Date: 2026-05-29
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op

from musclebuilder.adapters.outbound.db.models import Base

revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create every table defined on the ORM metadata. `checkfirst=True` keeps
    # this idempotent against databases bootstrapped by the old create_all path.
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind, checkfirst=True)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
