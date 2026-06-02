from __future__ import annotations

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class NewsletterPrefs(BaseModel):
    """A user's daily-email preferences. `send_hour` is interpreted in the
    stored IANA `timezone`, so the cron can fan out per local morning."""

    model_config = ConfigDict(frozen=True)
    id: UUID | None = None
    user_id: UUID
    enabled: bool = False
    send_hour: int = Field(default=7, ge=0, le=23)
    timezone: str = "UTC"
    unsubscribe_token: str = ""


class VolumeRow(BaseModel):
    model_config = ConfigDict(frozen=True)
    muscle: str
    actual: int
    target: int
    pct: float


class DailyDigest(BaseModel):
    """Deterministic, render-ready snapshot of a user's day. The AI coach note
    is generated separately and supplied at render time, keeping this pure."""

    model_config = ConfigDict(frozen=True)
    user_name: str
    date_label: str
    readiness_score: int | None = None
    readiness_band: str = "unknown"
    readiness_advice: str = ""
    suggestion_split: str = "rest"
    suggestion_rationale: str = ""
    suggestion_exercises: list[str] = Field(default_factory=list)
    streak_current: int = 0
    streak_longest: int = 0
    prs: list[dict] = Field(default_factory=list)
    volume_total_sets: int = 0
    volume_rows: list[VolumeRow] = Field(default_factory=list)
