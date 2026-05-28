from __future__ import annotations

from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ScheduleEntry(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    weekday: int  # 0=Mon .. 6=Sun
    time_slot: str  # e.g. "09:00"
    kind: Literal["workout", "cardio", "rest"]
    template_id: str | None = None
    exercises: tuple[dict, ...] = ()


class WeekPlan(BaseModel):
    model_config = ConfigDict(frozen=True)
    user_id: UUID
    week_start: date
    entries: tuple[ScheduleEntry, ...]


class ProgramTemplate(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    name: str
    days_per_week: int
    periodization_type: str
    structure: dict
