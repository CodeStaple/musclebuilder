from __future__ import annotations

import base64
import json
from typing import AsyncIterator

from groq import AsyncGroq

from musclebuilder.config import settings


def resolve_groq_api_key(user_key: str | None = None) -> str:
    """Pick the effective Groq key: a user's BYOK key wins, otherwise the
    server-wide key. Returns "" when neither is configured."""
    return (user_key or "").strip() or settings.groq_api_key


class GroqChatAdapter:
    def __init__(self, api_key: str | None = None):
        self.api_key = resolve_groq_api_key(api_key)
        self.client = AsyncGroq(api_key=self.api_key or "dummy")

    async def stream(
        self,
        messages: list[dict],
        tools: list[dict],
        reasoning_effort: str = "medium",
    ) -> AsyncIterator[dict]:
        if not self.api_key:
            yield {"type": "content", "delta": "Add your Groq API key in Settings (or configure GROQ_API_KEY on the server) to enable AI chat."}
            yield {"type": "done"}
            return
        stream = await self.client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=messages,
            tools=tools or None,
            stream=True,
            temperature=0.7,
            extra_body={"reasoning_effort": reasoning_effort},
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta
            if getattr(delta, "reasoning", None):
                yield {"type": "reasoning", "delta": delta.reasoning}
            if delta.content:
                yield {"type": "content", "delta": delta.content}
            if delta.tool_calls:
                for tc in delta.tool_calls:
                    yield {
                        "type": "tool_call",
                        "delta": {
                            "index": getattr(tc, "index", 0),
                            "id": tc.id,
                            "name": tc.function.name if tc.function else None,
                            "arguments": tc.function.arguments if tc.function else "",
                        },
                    }
            if chunk.choices[0].finish_reason:
                yield {"type": "done", "finish_reason": chunk.choices[0].finish_reason}


class GroqTranscriptionAdapter:
    """Speech-to-text via Groq's hosted Whisper model. Used by the AI coach so
    users can dictate messages instead of typing."""

    def __init__(self, api_key: str | None = None):
        self.api_key = resolve_groq_api_key(api_key)
        self.client = AsyncGroq(api_key=self.api_key or "dummy")

    async def transcribe(self, audio_bytes: bytes, filename: str, language: str | None = None) -> str:
        if not self.api_key:
            return ""
        kwargs: dict = {
            "file": (filename, audio_bytes),
            "model": "whisper-large-v3-turbo",
            "response_format": "json",
            "temperature": 0.0,
        }
        if language:
            kwargs["language"] = language
        result = await self.client.audio.transcriptions.create(**kwargs)
        return (getattr(result, "text", "") or "").strip()

    async def transcribe_words(self, audio_bytes: bytes, filename: str) -> list[dict]:
        """Transcribe with word-level timestamps. Used for forced alignment so
        the coach's lip-sync tracks the actual spoken audio. Returns a list of
        {"text", "start", "end"} dicts (empty on failure / no key)."""
        if not self.api_key:
            return []
        result = await self.client.audio.transcriptions.create(
            file=(filename, audio_bytes),
            model="whisper-large-v3-turbo",
            response_format="verbose_json",
            timestamp_granularities=["word"],
            temperature=0.0,
        )
        words = getattr(result, "words", None) or []
        out: list[dict] = []
        for w in words:
            text = w.get("word") if isinstance(w, dict) else getattr(w, "word", None)
            start = w.get("start") if isinstance(w, dict) else getattr(w, "start", None)
            end = w.get("end") if isinstance(w, dict) else getattr(w, "end", None)
            if text is None or start is None or end is None:
                continue
            out.append({"text": str(text), "start": float(start), "end": float(end)})
        return out


class GroqTTSAdapter:
    """Text-to-speech via Groq's hosted PlayAI model. Powers the voice coach's
    spoken replies. Returns b"" when no API key is configured."""

    def __init__(self, api_key: str | None = None):
        self.api_key = resolve_groq_api_key(api_key)
        self.client = AsyncGroq(api_key=self.api_key or "dummy")

    async def synthesize(self, text: str, voice: str | None = None) -> bytes:
        if not self.api_key or not text.strip():
            return b""
        try:
            response = await self.client.audio.speech.create(
                model=settings.groq_tts_model,
                voice=voice or settings.groq_tts_voice,
                input=text,
                response_format="wav",
            )
            return await response.read()
        except Exception:
            # PlayAI TTS is a separate opt-in on the Groq account (model terms
            # must be accepted) and can 400/403 even when chat works. Degrade to
            # an empty result so the client can fall back to browser speech
            # instead of surfacing a 500.
            return b""


class GroqVisionAdapter:
    def __init__(self, api_key: str | None = None):
        self.api_key = resolve_groq_api_key(api_key)
        self.client = AsyncGroq(api_key=self.api_key or "dummy")

    async def analyze_food(self, image_bytes: bytes, mime: str) -> dict:
        if not self.api_key:
            return {"name": "Unknown food", "grams_estimate": 200, "confidence": 0.3, "macros": {"p": 20, "c": 30, "f": 10, "kcal": 350}}
        b64 = base64.b64encode(image_bytes).decode()
        response = await self.client.chat.completions.create(
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            messages=[
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": 'Analyze this food. Return JSON only: {"name","grams_estimate","confidence","macros":{"p","c","f","kcal"}}'},
                        {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
                    ],
                }
            ],
            temperature=0.2,
        )
        text = response.choices[0].message.content or "{}"
        try:
            start = text.find("{")
            end = text.rfind("}") + 1
            return json.loads(text[start:end])
        except json.JSONDecodeError:
            return {"name": "Unknown", "grams_estimate": 200, "confidence": 0.2, "macros": {"p": 15, "c": 25, "f": 8, "kcal": 280}}
