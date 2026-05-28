from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Tempo(BaseModel):
    model_config = ConfigDict(frozen=True)
    eccentric: int = 2
    pause: int = 0
    concentric: int = 1


class SetLog(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    session_id: UUID | None = None
    exercise_id: str
    set_index: int
    reps: int
    weight_kg: float
    rpe: float | None = Field(default=None, ge=1, le=10)
    rir: int | None = Field(default=None, ge=0, le=10)
    tempo: Tempo | None = None
    completed_at: datetime


class WorkoutSession(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    started_at: datetime
    finished_at: datetime | None = None
    notes: str | None = None
    source: Literal["manual", "template", "apple_health"] = "manual"
    sets: tuple[SetLog, ...] = ()


class Exercise(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    name: str
    primary_muscles: dict[str, float]
    secondary_muscles: dict[str, float]
    equipment_ids: tuple[str, ...] = ()
    movement_pattern: str = "compound"
    default_unilateral: bool = False
    demo_url: str | None = None
