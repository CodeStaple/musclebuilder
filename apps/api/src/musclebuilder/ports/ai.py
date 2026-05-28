from __future__ import annotations

from typing import AsyncIterator, Protocol


class ChatPort(Protocol):
    async def stream(
        self,
        messages: list[dict],
        tools: list[dict],
        reasoning_effort: str = "medium",
    ) -> AsyncIterator[dict]: ...


class VisionPort(Protocol):
    async def analyze_food(self, image_bytes: bytes, mime: str) -> dict: ...
