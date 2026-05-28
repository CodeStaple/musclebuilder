from __future__ import annotations

import base64
import json
from typing import AsyncIterator

from groq import AsyncGroq

from musclebuilder.config import settings


class GroqChatAdapter:
    def __init__(self):
        self.client = AsyncGroq(api_key=settings.groq_api_key or "dummy")

    async def stream(
        self,
        messages: list[dict],
        tools: list[dict],
        reasoning_effort: str = "medium",
    ) -> AsyncIterator[dict]:
        if not settings.groq_api_key:
            yield {"type": "content", "delta": "Configure GROQ_API_KEY to enable AI chat."}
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
                    yield {"type": "tool_call", "delta": {"id": tc.id, "name": tc.function.name if tc.function else None, "arguments": tc.function.arguments if tc.function else ""}}
            if chunk.choices[0].finish_reason:
                yield {"type": "done", "finish_reason": chunk.choices[0].finish_reason}


class GroqVisionAdapter:
    def __init__(self):
        self.client = AsyncGroq(api_key=settings.groq_api_key or "dummy")

    async def analyze_food(self, image_bytes: bytes, mime: str) -> dict:
        if not settings.groq_api_key:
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
