from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlHealthRepo, SqlWorkoutRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.heatmap_compute import compute_current_heatmap, heatmap_events_for_muscle
from musclebuilder.application.readiness import compute_readiness

router = APIRouter(prefix="/heatmap", tags=["heatmap"])

# Raw heat is an unbounded "stimulus load" (volume/e1RM * RPE, decayed + summed).
# Clients render it as fractional fatigue in [0, 1] (recovery = 1 - heat), so we
# squash it through a saturating curve here. ~HEAT_FULL_LOAD reads as ~63% fatigue.
HEAT_FULL_LOAD = 10.0


def _to_fatigue(raw: dict[str, float]) -> dict[str, float]:
    return {k: round(1.0 - math.exp(-max(v, 0.0) / HEAT_FULL_LOAD), 4) for k, v in raw.items()}


@router.get("/current")
async def get_current_heatmap(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    from_dt = datetime.now(timezone.utc) - timedelta(days=14)
    events = await repo.get_stimulus_events(user_id, from_dt)
    stimulus_events = [(ts, sm) for ts, _, _, _, sm in events]
    # Readiness stretches recovery time constants: low readiness -> heat lingers.
    readiness = compute_readiness(await SqlHealthRepo(session).readiness_inputs(user_id))
    heat = compute_current_heatmap(
        stimulus_events, datetime.now(timezone.utc), tau_scale=readiness["tau_multiplier"]
    )
    return _to_fatigue({k: float(v) for k, v in heat.items()})


@router.get("/predicted")
async def get_predicted_heatmap(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    from_dt = datetime.now(timezone.utc) - timedelta(days=14)
    events = await repo.get_stimulus_events(user_id, from_dt)
    stimulus_events = [(ts, sm) for ts, _, _, _, sm in events]
    week_end = datetime.now(timezone.utc) + timedelta(days=(6 - datetime.now(timezone.utc).weekday()))
    heat = compute_current_heatmap(stimulus_events, week_end)
    return _to_fatigue({k: float(v) for k, v in heat.items()})


@router.get("/{muscle}/events")
async def get_muscle_events(muscle: str, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    from_dt = datetime.now(timezone.utc) - timedelta(days=14)
    events = await repo.get_stimulus_events(user_id, from_dt)
    return heatmap_events_for_muscle(events, muscle, datetime.now(timezone.utc))
