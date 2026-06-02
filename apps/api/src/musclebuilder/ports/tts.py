from __future__ import annotations

from typing import Protocol


class TextToSpeech(Protocol):
    """Outbound port for text-to-speech synthesis (the voice coach replies)."""

    async def synthesize(self, text: str, voice: str | None = None) -> bytes:
        """Return encoded audio bytes (WAV) for the given text, or b"" when
        synthesis is unavailable (e.g. no API key)."""
        ...
