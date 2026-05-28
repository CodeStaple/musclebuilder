from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class RecoveryCurve(BaseModel):
    model_config = ConfigDict(frozen=True)
    muscle_id: str
    tau_hours: float = 36.0


class MoodCheckin(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    energy: int = Field(ge=1, le=10)
    sleep_hours: float
    soreness: dict[str, int] = Field(default_factory=dict)
    mood: int = Field(ge=1, le=10)
    logged_at: datetime
