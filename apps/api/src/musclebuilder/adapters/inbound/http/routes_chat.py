from __future__ import annotations

import json
from uuid import UUID

import base64

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.ai.groq_chat import (
    GroqChatAdapter,
    GroqTranscriptionAdapter,
    GroqTTSAdapter,
)
from musclebuilder.application.visemes import words_to_viseme_cues
from musclebuilder.domain.viseme import Word
from musclebuilder.adapters.outbound.db.repositories import (
    SqlChatRepo,
    SqlPRRepo,
    SqlUserRepo,
    SqlWorkoutRepo,
)
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.application.chat_orchestrator import (
    ONBOARDING_TOOLS,
    SETUP_WRITE_TOOLS,
    TOOL_DEFINITIONS,
    build_chat_messages,
    build_onboarding_messages,
)
from musclebuilder.application.chat_tools import execute_tool
from musclebuilder.application.heatmap_compute import compute_current_heatmap
from datetime import datetime, timedelta, timezone

router = APIRouter(prefix="/chat", tags=["chat"])

# Tools that mutate state require an explicit confirm=true before they run.
WRITE_TOOLS = {"log_set", "log_food"} | SETUP_WRITE_TOOLS
MAX_TOOL_STEPS = 4


class ChatStreamRequest(BaseModel):
    session_id: str | None = None
    message: str
    reasoning_effort: str = "medium"
    model: str | None = None
    mode: str = "coach"  # "coach" | "onboarding"
    context: dict | None = None  # optional screen context (selected muscle, exercise, …)


async def _build_context(user_id: UUID, session: AsyncSession) -> dict:
    user_repo = SqlUserRepo(session)
    workout_repo = SqlWorkoutRepo(session)
    goal = await user_repo.get_goal(user_id)
    gym = await user_repo.get_gym_profile(user_id)
    events = await workout_repo.get_stimulus_events(user_id, datetime.now(timezone.utc) - timedelta(days=14))
    heat_events = [(ts, stim) for ts, _n, _e, _i, stim in events]
    heatmap = compute_current_heatmap(heat_events, datetime.now(timezone.utc))
    # HeatValue is a float subclass — the value itself is the heat magnitude.
    top5 = sorted(heatmap.items(), key=lambda x: -float(x[1]))[:5]
    pr_rows = await SqlPRRepo(session).list(user_id)
    prs = [
        {"exercise_id": p.exercise_id, "e1rm": p.e1rm, "weight_kg": p.weight_kg, "reps": p.reps}
        for p in pr_rows[:5]
    ]
    return {
        "goal": goal.type.value if goal else "hypertrophy",
        "heatmap": {k: round(float(v), 2) for k, v in top5},
        "equipment": list(gym.available_equipment_ids) if gym else [],
        "week_plan": "see schedule",
        "macros_7d": {},
        "prs": prs,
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
    if body.context:
        context["screen"] = body.context
    onboarding = body.mode == "onboarding"
    if onboarding:
        messages = build_onboarding_messages(body.message, history_msgs, context)
        tools = ONBOARDING_TOOLS
    else:
        messages = build_chat_messages(body.message, history_msgs, context)
        tools = TOOL_DEFINITIONS
    await chat_repo.add_message(session_id, "user", body.message)
    user_key = await SqlUserRepo(session).get_groq_api_key(user_id)
    adapter = GroqChatAdapter(api_key=user_key)

    def _sse(obj: dict) -> str:
        return f"data: {json.dumps(obj)}\n\n"

    async def event_generator():
        # Surface the (possibly freshly created) session id so the client can
        # track it and reload history for this conversation later.
        yield _sse({"type": "session", "session_id": str(session_id)})
        convo = list(messages)
        final_text = ""

        for _step in range(MAX_TOOL_STEPS + 1):
            # index -> {id, name, arguments(str)} assembled from streamed fragments
            tool_frags: dict[int, dict] = {}
            text_parts: list[str] = []

            async for chunk in adapter.stream(convo, tools, body.reasoning_effort):
                ctype = chunk.get("type")
                if ctype == "content":
                    text_parts.append(chunk["delta"])
                    yield _sse(chunk)
                elif ctype == "reasoning":
                    yield _sse(chunk)
                elif ctype == "tool_call":
                    d = chunk["delta"]
                    idx = d.get("index") or 0
                    slot = tool_frags.setdefault(idx, {"id": None, "name": None, "arguments": ""})
                    if d.get("id"):
                        slot["id"] = d["id"]
                    if d.get("name"):
                        slot["name"] = d["name"]
                    if d.get("arguments"):
                        slot["arguments"] += d["arguments"]
                    yield _sse(chunk)

            text = "".join(text_parts)

            calls = [s for s in tool_frags.values() if s.get("name")]
            if not calls:
                final_text = text  # model produced a final answer with no further tool use
                break

            # Record the assistant's tool-call turn so the follow-up has context.
            assistant_tool_calls = [
                {
                    "id": s["id"] or f"call_{i}",
                    "type": "function",
                    "function": {"name": s["name"], "arguments": s["arguments"] or "{}"},
                }
                for i, s in enumerate(calls)
            ]
            convo.append({"role": "assistant", "content": text or "", "tool_calls": assistant_tool_calls})
            # Persist it too, so later turns can replay the tool flow and don't
            # re-ask or re-preview steps that were already handled.
            await chat_repo.add_message(session_id, "assistant", text or "", tool_calls=assistant_tool_calls)

            # Execute each tool, feeding results back into the conversation.
            for i, s in enumerate(calls):
                name = s["name"]
                try:
                    args = json.loads(s["arguments"]) if s["arguments"] else {}
                except json.JSONDecodeError:
                    args = {}
                if name in WRITE_TOOLS and not args.get("confirm"):
                    result = {
                        "status": "confirm_required",
                        "tool": name,
                        "args": args,
                        "message": "Reply to confirm; the assistant will re-call with confirm=true.",
                    }
                else:
                    result = await execute_tool(name, args, user_id, session)
                yield _sse({"type": "tool_result", "name": name, "result": result})
                call_id = s["id"] or f"call_{i}"
                tool_content = json.dumps(result)
                convo.append({"role": "tool", "tool_call_id": call_id, "content": tool_content})
                await chat_repo.add_message(
                    session_id,
                    "tool",
                    tool_content,
                    tool_calls={"tool_call_id": call_id, "name": name},
                )
            # loop continues: model now reasons over the tool results

        final_text = final_text.strip()
        if final_text:
            await chat_repo.add_message(session_id, "assistant", final_text)
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile,
    language: str | None = None,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Transcribe a recorded voice clip to text so it can be sent as a chat
    message. Returns an empty string when AI is not configured."""
    user_key = await SqlUserRepo(session).get_groq_api_key(user_id)
    adapter = GroqTranscriptionAdapter(api_key=user_key)
    data = await file.read()
    text = await adapter.transcribe(data, file.filename or "audio.webm", language)
    return {"text": text}


class ChatTTSRequest(BaseModel):
    text: str
    voice: str | None = None


@router.post("/tts")
async def synthesize_speech(
    body: ChatTTSRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Synthesize the coach's spoken reply and derive a true-viseme lip-sync
    timeline via forced alignment (re-transcribe the generated audio for
    word timestamps -> phonemes -> visemes). Returns 204 when AI is off or the
    text is empty so the client can fall back to silent text."""
    text = body.text.strip()
    if not text:
        return Response(status_code=204)
    user_key = await SqlUserRepo(session).get_groq_api_key(user_id)
    tts = GroqTTSAdapter(api_key=user_key)
    audio = await tts.synthesize(text, body.voice)
    if not audio:
        return Response(status_code=204)

    cues: list[dict] = []
    try:
        words_raw = await GroqTranscriptionAdapter(api_key=user_key).transcribe_words(audio, "coach.wav")
        words = [Word(text=w["text"], start=w["start"], end=w["end"]) for w in words_raw]
        cues = [{"s": round(c.start, 3), "e": round(c.end, 3), "v": c.viseme} for c in words_to_viseme_cues(words)]
    except Exception:
        cues = []  # lip-sync degrades to amplitude-driven on the client

    return {
        "audio_b64": base64.b64encode(audio).decode(),
        "format": "wav",
        "cues": cues,
    }


@router.get("/sessions")
async def list_sessions(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlChatRepo(session)
    return await repo.list_sessions(user_id)


@router.post("/sessions")
async def create_session(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    repo = SqlChatRepo(session)
    sid = await repo.create_session(user_id)
    return {"id": str(sid)}


@router.get("/sessions/{session_id}/messages")
async def get_session_messages(
    session_id: UUID,
    limit: int = 100,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Full message history for one of the caller's chat sessions, oldest first."""
    repo = SqlChatRepo(session)
    if not await repo.user_owns_session(session_id, user_id):
        raise HTTPException(404, "Session not found")
    msgs, _ = await repo.list_messages(session_id, None, max(1, min(limit, 500)))
    return msgs


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Delete a chat session and all of its messages."""
    repo = SqlChatRepo(session)
    if not await repo.user_owns_session(session_id, user_id):
        raise HTTPException(404, "Session not found")
    await repo.delete_session(session_id)
    return {"ok": True}
