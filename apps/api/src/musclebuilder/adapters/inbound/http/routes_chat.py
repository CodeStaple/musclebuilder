from __future__ import annotations

import json
from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.ai.groq_chat import GroqChatAdapter
from musclebuilder.adapters.outbound.db.repositories import SqlChatRepo, SqlUserRepo, SqlWorkoutRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.chat_orchestrator import TOOL_DEFINITIONS, build_chat_messages
from musclebuilder.application.chat_tools import execute_tool
from musclebuilder.application.heatmap_compute import compute_current_heatmap
from datetime import datetime, timedelta, timezone

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatStreamRequest(BaseModel):
    session_id: str | None = None
    message: str
    reasoning_effort: str = "medium"
    model: str | None = None


async def _build_context(user_id: UUID, session: AsyncSession) -> dict:
    user_repo = SqlUserRepo(session)
    workout_repo = SqlWorkoutRepo(session)
    goal = await user_repo.get_goal(user_id)
    gym = await user_repo.get_gym_profile(user_id)
    events = await workout_repo.get_stimulus_events(user_id, datetime.now(timezone.utc) - timedelta(days=14))
    heat_events = [(ts, stim) for ts, _n, _e, _i, stim in events]
    heatmap = compute_current_heatmap(heat_events, datetime.now(timezone.utc))
    top5 = sorted(heatmap.items(), key=lambda x: -x[1].heat)[:5]
    return {
        "goal": goal.type.value if goal else "hypertrophy",
        "heatmap": {k: round(v.heat, 2) for k, v in top5},
        "equipment": list(gym.available_equipment_ids) if gym else [],
        "week_plan": "see schedule",
        "macros_7d": {},
        "prs": [],
    }


@router.post("/stream")
async def chat_stream(
    body: ChatStreamRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    chat_repo = SqlChatRepo(session)
    session_id = UUID(body.session_id) if body.session_id else await chat_repo.create_session(user_id)
    history_msgs, _ = await chat_repo.list_messages(session_id, None, 20)
    context = await _build_context(user_id, session)
    messages = build_chat_messages(body.message, history_msgs, context)
    await chat_repo.add_message(session_id, "user", body.message)
    adapter = GroqChatAdapter()

    async def event_generator():
        tool_calls_acc: list[dict] = []
        async for chunk in adapter.stream(messages, TOOL_DEFINITIONS, body.reasoning_effort):
            if chunk.get("type") == "tool_call":
                tool_calls_acc.append(chunk)
                yield f"data: {json.dumps(chunk)}\n\n"
            elif chunk.get("type") == "content":
                yield f"data: {json.dumps(chunk)}\n\n"
            elif chunk.get("type") == "reasoning":
                yield f"data: {json.dumps(chunk)}\n\n"

        for tc in tool_calls_acc:
            fn = tc.get("function", {})
            name = fn.get("name", "")
            args = fn.get("arguments", {})
            if isinstance(args, str):
                try:
                    args = json.loads(args)
                except json.JSONDecodeError:
                    args = {}
            result = await execute_tool(name, args, user_id, session)
            result_chunk = {"type": "tool_result", "name": name, "result": result}
            yield f"data: {json.dumps(result_chunk)}\n\n"

        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.get("/sessions")
async def list_sessions(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlChatRepo(session)
    return await repo.list_sessions(user_id)


@router.post("/sessions")
async def create_session(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlChatRepo(session)
    sid = await repo.create_session(user_id)
    return {"id": str(sid)}
