from __future__ import annotations

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.models import ScheduleEntryModel
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.schedule_optimize import apply_program_template, detect_overlap_conflicts, generate_week_plan
from musclebuilder.domain.schedule import ScheduleEntry, WeekPlan

router = APIRouter(prefix="/schedule", tags=["schedule"])


@router.get("/week")
async def get_week(week_start: date, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    r = await session.execute(
        select(ScheduleEntryModel).where(ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == week_start)
    )
    entries = [
        ScheduleEntry(
            id=m.id, user_id=m.user_id, weekday=m.weekday, time_slot=m.time_slot,
            kind=m.kind, template_id=m.template_id, exercises=tuple(m.exercises or []),
        )
        for m in r.scalars()
    ]
    plan = WeekPlan(user_id=user_id, week_start=week_start, entries=tuple(entries))
    conflicts = detect_overlap_conflicts(plan)
    return {"plan": {"week_start": str(week_start), "entries": [e.model_dump() for e in entries]}, "conflicts": conflicts}


class SaveWeekRequest(BaseModel):
    week_start: date
    entries: list[dict]


@router.put("/week")
async def save_week(body: SaveWeekRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    await session.execute(
        ScheduleEntryModel.__table__.delete().where(
            ScheduleEntryModel.user_id == user_id, ScheduleEntryModel.week_start == body.week_start
        )
    )
    for e in body.entries:
        m = ScheduleEntryModel(
            user_id=user_id, weekday=e["weekday"], time_slot=e.get("time_slot", "09:00"),
            kind=e.get("kind", "workout"), template_id=e.get("template_id"),
            exercises=e.get("exercises", []), week_start=body.week_start,
        )
        session.add(m)
    await session.commit()
    return {"ok": True}


class AutoWeekRequest(BaseModel):
    week_start: date
    days_per_week: int = 3
    goal: str = "hypertrophy"


@router.post("/auto")
async def auto_week(body: AutoWeekRequest, user_id: UUID = Depends(get_current_user_id)):
    plan = generate_week_plan(body.goal, body.days_per_week, [], user_id, body.week_start)
    return {"entries": [e.model_dump() for e in plan.entries]}
