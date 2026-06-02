from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ApiToken(BaseModel):
    """Metadata for a personal API token (never carries the secret value)."""

    model_config = ConfigDict(frozen=True)
    id: UUID
    user_id: UUID
    name: str
    prefix: str
    scopes: tuple[str, ...] = ()
    created_at: datetime | None = None
    last_used_at: datetime | None = None
    expires_at: datetime | None = None
    revoked_at: datetime | None = None
