from __future__ import annotations

from datetime import date, datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlHealthRepo, SqlMoodRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.readiness import compute_readiness
from musclebuilder.domain.recovery import MoodCheckin

router = APIRouter(tags=["readiness"])


@router.get("/readiness")
async def get_readiness(
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    inputs = await SqlHealthRepo(session).readiness_inputs(user_id)
    return compute_readiness(inputs)


class CheckinRequest(BaseModel):
    energy: int = Field(ge=1, le=10)
    sleep_hours: float = Field(ge=0, le=24)
    mood: int = Field(ge=1, le=10)
    soreness: dict[str, int] = Field(default_factory=dict)


@router.post("/checkin")
async def create_checkin(
    body: CheckinRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlMoodRepo(session)
    checkin = MoodCheckin(
        user_id=user_id,
        energy=body.energy,
        sleep_hours=body.sleep_hours,
        mood=body.mood,
        soreness=body.soreness,
        logged_at=datetime.now(timezone.utc),
    )
    saved = await repo.add(checkin)
    # Return the refreshed readiness so the UI can update immediately.
    inputs = await SqlHealthRepo(session).readiness_inputs(user_id)
    return {"checkin_id": str(saved.id), "readiness": compute_readiness(inputs)}


@router.get("/checkin")
async def get_checkin(
    day: date | None = None,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlMoodRepo(session)
    checkin = await repo.get(user_id, day or datetime.now(timezone.utc).date())
    if not checkin:
        return None
    return {
        "energy": checkin.energy,
        "sleep_hours": checkin.sleep_hours,
        "mood": checkin.mood,
        "soreness": checkin.soreness,
        "logged_at": checkin.logged_at.isoformat(),
    }
