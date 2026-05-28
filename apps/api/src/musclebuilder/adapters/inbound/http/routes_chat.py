from __future__ import annotations

import json
from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.ai.groq_chat import GroqChatAdapter
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.chat_orchestrator import TOOL_DEFINITIONS, build_chat_messages

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatStreamRequest(BaseModel):
    session_id: str | None = None
    message: str
    reasoning_effort: str = "medium"


@router.post("/stream")
async def chat_stream(body: ChatStreamRequest, user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    adapter = GroqChatAdapter()
    messages = build_chat_messages(body.message, [], {"goal": "hypertrophy", "heatmap": {}})

    async def event_generator():
        async for chunk in adapter.stream(messages, TOOL_DEFINITIONS, body.reasoning_effort):
            yield f"data: {json.dumps(chunk)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.get("/sessions")
async def list_sessions(user_id: UUID = Depends(get_current_user_id)):
    return []


@router.post("/sessions")
async def create_session(user_id: UUID = Depends(get_current_user_id)):
    import uuid
    return {"id": str(uuid.uuid4())}
