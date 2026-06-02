from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class Word(BaseModel):
    """A single transcribed word with its audio time span (seconds)."""

    model_config = ConfigDict(frozen=True)
    text: str
    start: float
    end: float


class VisemeCue(BaseModel):
    """A mouth-shape (viseme) active over an audio time span (seconds). `viseme`
    is an Oculus/Microsoft viseme id consumed by the frontend lip-sync driver."""

    model_config = ConfigDict(frozen=True)
    start: float
    end: float
    viseme: str
