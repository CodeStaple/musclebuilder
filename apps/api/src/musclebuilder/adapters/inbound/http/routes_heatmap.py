from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlWorkoutRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.heatmap_compute import compute_current_heatmap, heatmap_events_for_muscle

router = APIRouter(prefix="/heatmap", tags=["heatmap"])


@router.get("/current")
async def get_current_heatmap(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    from_dt = datetime.now(timezone.utc) - timedelta(days=14)
    events = await repo.get_stimulus_events(user_id, from_dt)
    stimulus_events = [(ts, sm) for ts, _, _, _, sm in events]
    heat = compute_current_heatmap(stimulus_events, datetime.now(timezone.utc))
    return {k: float(v) for k, v in heat.items()}


@router.get("/predicted")
async def get_predicted_heatmap(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    from_dt = datetime.now(timezone.utc) - timedelta(days=14)
    events = await repo.get_stimulus_events(user_id, from_dt)
    stimulus_events = [(ts, sm) for ts, _, _, _, sm in events]
    week_end = datetime.now(timezone.utc) + timedelta(days=(6 - datetime.now(timezone.utc).weekday()))
    heat = compute_current_heatmap(stimulus_events, week_end)
    return {k: float(v) for k, v in heat.items()}


@router.get("/{muscle}/events")
async def get_muscle_events(muscle: str, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    from_dt = datetime.now(timezone.utc) - timedelta(days=14)
    events = await repo.get_stimulus_events(user_id, from_dt)
    return heatmap_events_for_muscle(events, muscle, datetime.now(timezone.utc))
