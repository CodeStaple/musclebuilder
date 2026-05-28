from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class BodyMetrics(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    weight_kg: float
    height_cm: float
    body_fat_pct: float | None = None
    recorded_at: datetime


class PR(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    exercise_id: str
    weight_kg: float
    reps: int
    e1rm: float
    achieved_at: datetime


class ProgressPhoto(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    object_key: str
    pose: str = "front"
    taken_at: datetime
