from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlPRRepo, SqlWorkoutRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.prs import detect_pr
from musclebuilder.domain.workout import SetLog, WorkoutSession

router = APIRouter(prefix="/workouts", tags=["workouts"])


class StartWorkoutRequest(BaseModel):
    notes: str | None = None


class AddSetRequest(BaseModel):
    exercise_id: str
    set_index: int
    reps: int
    weight_kg: float
    rpe: float | None = None
    rir: int | None = None


class FinishWorkoutRequest(BaseModel):
    notes: str | None = None


@router.post("")
async def start_workout(body: StartWorkoutRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    ws = WorkoutSession(user_id=user_id, started_at=datetime.now(timezone.utc), notes=body.notes)
    return await repo.create_session(ws)


@router.post("/{session_id}/sets")
async def add_set(session_id: UUID, body: AddSetRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    ws = await repo.get_session(session_id)
    if not ws or ws.user_id != user_id:
        raise HTTPException(404, "Session not found")
    sl = SetLog(
        exercise_id=body.exercise_id, set_index=body.set_index, reps=body.reps,
        weight_kg=body.weight_kg, rpe=body.rpe, rir=body.rir, completed_at=datetime.now(timezone.utc),
    )
    saved = await repo.add_set(session_id, sl)

    # Persist a PR if this set's estimated 1RM beats the prior best for the lift.
    pr_repo = SqlPRRepo(session)
    best = await pr_repo.get_best(user_id, body.exercise_id)
    pr = detect_pr(
        user_id, body.exercise_id, body.weight_kg, body.reps,
        best_e1rm=best.e1rm if best else None,
        achieved_at=saved.completed_at,
    )
    pr_out = None
    if pr is not None:
        saved_pr = await pr_repo.add(pr)
        pr_out = {
            "exercise_id": saved_pr.exercise_id,
            "weight_kg": saved_pr.weight_kg,
            "reps": saved_pr.reps,
            "e1rm": saved_pr.e1rm,
            "previous_e1rm": best.e1rm if best else None,
        }

    return {"set": saved, "pr": pr_out, "is_pr": pr_out is not None}


@router.patch("/{session_id}")
async def finish_workout(session_id: UUID, body: FinishWorkoutRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    ws = await repo.get_session(session_id)
    if not ws or ws.user_id != user_id:
        raise HTTPException(404, "Session not found")
    return await repo.finish_session(session_id, body.notes)


@router.get("")
async def list_workouts(from_dt: datetime | None = None, to_dt: datetime | None = None, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    from_dt = from_dt or datetime.now(timezone.utc) - timedelta(days=30)
    to_dt = to_dt or datetime.now(timezone.utc)
    return await repo.list_sessions(user_id, from_dt, to_dt)


@router.get("/{session_id}")
async def get_workout(session_id: UUID, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    ws = await repo.get_session(session_id)
    if not ws or ws.user_id != user_id:
        raise HTTPException(404, "Session not found")
    return ws


@router.delete("/{session_id}")
async def delete_workout(session_id: UUID, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    ws = await repo.get_session(session_id)
    if not ws or ws.user_id != user_id:
        raise HTTPException(404, "Session not found")
    await repo.delete_session(session_id)
    return {"ok": True}


class PatchSetRequest(BaseModel):
    reps: int | None = None
    weight_kg: float | None = None
    rpe: float | None = None


@router.get("/{session_id}/sets")
async def list_sets(session_id: UUID, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlWorkoutRepo(session)
    ws = await repo.get_session(session_id)
    if not ws or ws.user_id != user_id:
        raise HTTPException(404, "Session not found")
    return await repo.list_sets_for_session(session_id)


@router.patch("/{session_id}/sets/{set_index}")
async def patch_set(
    session_id: UUID,
    set_index: int,
    body: PatchSetRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    ws = await repo.get_session(session_id)
    if not ws or ws.user_id != user_id:
        raise HTTPException(404, "Session not found")
    updated = await repo.update_set(session_id, set_index, **body.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(404, "Set not found")
    return updated


@router.delete("/{session_id}/sets/{set_index}")
async def delete_set(
    session_id: UUID,
    set_index: int,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlWorkoutRepo(session)
    ws = await repo.get_session(session_id)
    if not ws or ws.user_id != user_id:
        raise HTTPException(404, "Session not found")
    ok = await repo.delete_set(session_id, set_index)
    if not ok:
        raise HTTPException(404, "Set not found")
    return {"ok": True}
