from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlWorkoutRepo, SqlUserRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.streaks import compute_streak
from musclebuilder.config import settings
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
    experience: str | None = None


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


@router.get("/streak")
async def get_streak(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    sessions = await repo.list_sessions(
        user_id, datetime.now(timezone.utc) - timedelta(days=400), datetime.now(timezone.utc)
    )
    days = [s.started_at.date() for s in sessions if s.started_at]
    return compute_streak(days, datetime.now(timezone.utc).date())


class AiKeyStatus(BaseModel):
    enabled: bool  # whether AI chat will work for this user right now
    source: str  # "byok" (user key) | "server" (shared key) | "none"
    server_key_configured: bool  # whether the shared GROQ_API_KEY is set
    key_hint: str | None = None  # masked last-4 of the user's own key, if any


def _mask(key: str) -> str:
    tail = key[-4:] if len(key) >= 4 else key
    return f"…{tail}"


def _ai_key_status(user_key: str | None) -> AiKeyStatus:
    server = bool(settings.groq_api_key)
    has_user = bool(user_key)
    source = "byok" if has_user else ("server" if server else "none")
    return AiKeyStatus(
        enabled=has_user or server,
        source=source,
        server_key_configured=server,
        key_hint=_mask(user_key) if user_key else None,
    )


@router.get("/ai-key", response_model=AiKeyStatus)
async def get_ai_key(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    """AI key status. Never returns the full key — only whether chat is enabled,
    which key powers it, and a masked hint of the user's own key."""
    user_key = await SqlUserRepo(session).get_groq_api_key(user_id)
    return _ai_key_status(user_key)


class AiKeyUpdate(BaseModel):
    api_key: str


@router.put("/ai-key", response_model=AiKeyStatus)
async def set_ai_key(
    body: AiKeyUpdate,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Store the user's own (BYOK) Groq API key, overriding the shared key."""
    from fastapi import HTTPException

    key = body.api_key.strip()
    if not key.startswith("gsk_"):
        raise HTTPException(422, "That doesn't look like a Groq API key (expected to start with 'gsk_').")
    repo = SqlUserRepo(session)
    await repo.set_groq_api_key(user_id, key)
    return _ai_key_status(key)


@router.delete("/ai-key", response_model=AiKeyStatus)
async def clear_ai_key(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    """Remove the user's BYOK key, falling back to the shared server key."""
    repo = SqlUserRepo(session)
    await repo.set_groq_api_key(user_id, None)
    return _ai_key_status(None)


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
