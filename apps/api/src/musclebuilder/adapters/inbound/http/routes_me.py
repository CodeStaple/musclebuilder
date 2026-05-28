from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlUserRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.domain.user import Goal, GoalType, GymProfile

router = APIRouter(prefix="/me", tags=["me"])


class MeResponse(BaseModel):
    id: UUID
    email: str
    name: str
    units: str
    locale: str


class MeUpdate(BaseModel):
    name: str | None = None
    units: str | None = None
    locale: str | None = None
    timezone: str | None = None


@router.get("", response_model=MeResponse)
async def get_me(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlUserRepo(session)
    user = await repo.get_by_id(user_id)
    return MeResponse(id=user.id, email=user.email, name=user.name, units=user.units, locale=user.locale)


@router.patch("")
async def update_me(body: MeUpdate, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlUserRepo(session)
    fields = {k: v for k, v in body.model_dump().items() if v is not None}
    user = await repo.update(user_id, **fields)
    return MeResponse(id=user.id, email=user.email, name=user.name, units=user.units, locale=user.locale)


class GoalRequest(BaseModel):
    type: str
    calorie_offset: int = 0
    protein_g_per_kg: float = 2.0


@router.post("/goal")
async def set_goal(body: GoalRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlUserRepo(session)
    goal = Goal(user_id=user_id, type=GoalType(body.type), calorie_offset=body.calorie_offset, protein_g_per_kg=body.protein_g_per_kg)
    return await repo.set_goal(goal)


@router.get("/goal")
async def get_goal(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlUserRepo(session)
    goal = await repo.get_goal(user_id)
    return goal or {"type": "hypertrophy"}


class GymProfileRequest(BaseModel):
    available_equipment_ids: list[str]


@router.get("/gym-profile")
async def get_gym_profile(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlUserRepo(session)
    profile = await repo.get_gym_profile(user_id)
    return profile or {"available_equipment_ids": []}


@router.put("/gym-profile")
async def set_gym_profile(body: GymProfileRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlUserRepo(session)
    profile = GymProfile(user_id=user_id, available_equipment_ids=tuple(body.available_equipment_ids))
    return await repo.set_gym_profile(profile)


class PresetRequest(BaseModel):
    preset_id: str


@router.put("/gym-profile/preset")
async def set_gym_profile_preset(
    body: PresetRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    from musclebuilder.application import catalogs
    from fastapi import HTTPException

    preset = catalogs.get_equipment_preset(body.preset_id)
    if not preset:
        raise HTTPException(404, "Preset not found")
    repo = SqlUserRepo(session)
    profile = GymProfile(user_id=user_id, available_equipment_ids=preset.equipment_ids)
    await repo.set_gym_profile(profile)
    return {"ok": True, "preset": preset.name, "equipment_count": len(preset.equipment_ids)}
