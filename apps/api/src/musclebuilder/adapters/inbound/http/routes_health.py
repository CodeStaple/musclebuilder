from __future__ import annotations

import json
import secrets
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id, get_user_id_from_device_or_jwt
from musclebuilder.adapters.outbound.db.models import (
    DevicePairingModel,
    GarminConnectionModel,
    HealthSampleModel,
)
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.adapters.outbound.garmin import garmin_client
from musclebuilder.adapters.outbound.storage.s3_storage import RedisJobsAdapter, S3StorageAdapter
from musclebuilder.application.garmin_ingest import (
    daily_summary_to_samples,
    parse_activity_file,
)
from musclebuilder.config import settings

router = APIRouter(prefix="/health", tags=["health"])
apple_router = APIRouter(prefix="/health/apple", tags=["health"])


@apple_router.post("/import")
async def import_apple_health(
    file: UploadFile,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    storage = S3StorageAdapter()
    jobs = RedisJobsAdapter()
    data = await file.read()
    key = f"health/{user_id}/{file.filename}"
    await storage.upload(key, data, file.content_type or "application/zip")
    job_id = await jobs.enqueue(
        "apple_health_import",
        {"user_id": str(user_id), "object_key": key, "job_id": ""},
    )
    return {"job_id": job_id}


@apple_router.get("/shortcut")
async def apple_shortcut_config(user_id: UUID = Depends(get_current_user_id)):
    """
    Return everything an iOS user needs to log Health data daily without
    installing a separate app.

    The user creates a Shortcut that:
      1. Reads today's HealthKit samples (Steps, Resting HR, Sleep, Weight, HRV).
      2. POSTs them to POST /health/manual/today with their access token.
      3. Schedules the Shortcut via the Automation tab → Time of Day.

    We emit a token plus the exact JSON body shape the Shortcut should send.
    """
    import secrets as _secrets
    from datetime import datetime as _dt

    # Reuse the device pairing token mechanism — generate a long-lived token
    # the Shortcut can stash in plain text.
    token = _secrets.token_urlsafe(32)
    from musclebuilder.adapters.outbound.db.session import SessionLocal
    async with SessionLocal() as session:
        session.add(
            DevicePairingModel(
                user_id=user_id,
                device_token_hash=token,
                pairing_code=None,
                expires_at=None,
                last_synced_at=None,
            )
        )
        await session.commit()
    return {
        "endpoint": f"{settings.public_app_url.replace(':3000', ':8000') if ':3000' in settings.public_app_url else settings.public_app_url}/health/manual/today",
        "token": token,
        "method": "POST",
        "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        "body_template": {
            "steps": "<HealthKit: Step Count today, sum>",
            "sleep_hours": "<HealthKit: Sleep Analysis last night, hours>",
            "body_mass": "<HealthKit: Weight latest, kg>",
            "resting_hr": "<HealthKit: Resting Heart Rate latest>",
            "hrv": "<HealthKit: HRV SDNN latest>",
        },
        "instructions": [
            "On iPhone open Shortcuts → ‘+’ → New Shortcut.",
            "Add ‘Find Health Samples’ for each metric (Steps today, Sleep last night, Weight latest, Resting HR latest, HRV latest).",
            "Add ‘Get Contents of URL’ → POST → set Headers + JSON body from this response.",
            "Use values from the Find actions in the body.",
            "Switch to Automation tab → Time of Day (8 AM) → choose this Shortcut → Run immediately, no notification.",
        ],
        "generated_at": _dt.now(timezone.utc).isoformat(),
    }


@apple_router.get("/jobs/{job_id}")
async def get_job_status(job_id: str, user_id: UUID = Depends(get_current_user_id)):
    jobs = RedisJobsAdapter()
    return await jobs.get_status(job_id)


@apple_router.get("/jobs/{job_id}/events")
async def job_events(job_id: str, user_id: UUID = Depends(get_current_user_id)):
    from fastapi.responses import StreamingResponse

    async def gen():
        yield f"data: {json.dumps({'status': 'processing', 'pct': 0})}\n\n"
        yield f"data: {json.dumps({'status': 'complete', 'pct': 100, 'records': 0})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream")


class HealthSampleIn(BaseModel):
    sample_type: str
    value: float
    unit: str
    recorded_at: datetime
    metadata: dict | None = None


class LiveBatchRequest(BaseModel):
    anchor: str | None = None
    samples: list[HealthSampleIn]


class ManualTodayRequest(BaseModel):
    """Quick manual sync for today — no iOS app required."""

    steps: int | None = None
    sleep_hours: float | None = None
    hrv: float | None = None
    vo2max: float | None = None
    body_mass: float | None = None
    resting_hr: int | None = None
    recorded_at: datetime | None = None


MANUAL_UNITS = {
    "steps": "count",
    "sleep_hours": "hr",
    "hrv": "ms",
    "vo2max": "ml/kg/min",
    "body_mass": "kg",
    "resting_hr": "bpm",
    "heart_rate": "bpm",
    "active_energy": "kcal",
}


def _ingest_samples(
    session: AsyncSession,
    user_id: UUID,
    samples: list[HealthSampleIn],
    source: str,
) -> int:
    for s in samples:
        session.add(
            HealthSampleModel(
                user_id=user_id,
                sample_type=s.sample_type,
                value=s.value,
                unit=s.unit or MANUAL_UNITS.get(s.sample_type, ""),
                recorded_at=s.recorded_at,
                source=source,
                metadata_json=s.metadata,
            )
        )
    return len(samples)


@router.post("/manual")
async def manual_log(
    body: LiveBatchRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Log health samples from the web app (manual sync, no iPhone)."""
    if not body.samples:
        raise HTTPException(400, "At least one sample required")
    count = _ingest_samples(session, user_id, body.samples, "manual")
    await session.commit()
    return {"ingested": count, "source": "manual"}


@router.post("/manual/today")
async def manual_log_today(
    body: ManualTodayRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """One-shot log for today: steps, sleep, weight, HR, etc."""
    when = body.recorded_at or datetime.now(timezone.utc)
    fields = [
        ("steps", body.steps),
        ("sleep_hours", body.sleep_hours),
        ("hrv", body.hrv),
        ("vo2max", body.vo2max),
        ("body_mass", body.body_mass),
        ("resting_hr", body.resting_hr),
    ]
    samples: list[HealthSampleIn] = []
    for sample_type, value in fields:
        if value is None:
            continue
        samples.append(
            HealthSampleIn(
                sample_type=sample_type,
                value=float(value),
                unit=MANUAL_UNITS[sample_type],
                recorded_at=when,
            )
        )
    if not samples:
        raise HTTPException(400, "Provide at least one metric")
    count = _ingest_samples(session, user_id, samples, "manual")
    await session.commit()
    return {"ingested": count, "recorded_at": when.isoformat(), "source": "manual"}


@router.post("/live/batch")
async def live_batch(
    body: LiveBatchRequest,
    user_id: UUID = Depends(get_user_id_from_device_or_jwt),
    session: AsyncSession = Depends(get_session),
):
    _ingest_samples(session, user_id, body.samples, "ios")
    await session.commit()
    r = await session.execute(
        select(DevicePairingModel).where(DevicePairingModel.user_id == user_id).limit(1)
    )
    pairing = r.scalar_one_or_none()
    if pairing:
        pairing.last_synced_at = datetime.now(timezone.utc)
        await session.commit()
    return {"next_anchor": body.anchor or secrets.token_hex(8), "ingested": len(body.samples)}


@router.get("/summary")
async def health_summary(
    range: str = "7d",
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    days = {"7d": 7, "30d": 30, "90d": 90}.get(range, 7)
    since = datetime.now(timezone.utc) - timedelta(days=days)
    types = ["steps", "heart_rate", "hrv", "sleep_hours", "vo2max", "body_mass", "resting_hr"]
    out = {}
    for t in types:
        r = await session.execute(
            select(func.avg(HealthSampleModel.value), func.count())
            .where(HealthSampleModel.user_id == user_id, HealthSampleModel.sample_type == t, HealthSampleModel.recorded_at >= since)
        )
        avg, count = r.one()
        out[t] = {"avg": float(avg) if avg is not None else None, "count": count}
    return {"range": range, "metrics": out}


@router.get("/timeseries")
async def health_timeseries(
    type: str,
    from_dt: datetime | None = None,
    to_dt: datetime | None = None,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    to_dt = to_dt or datetime.now(timezone.utc)
    from_dt = from_dt or (to_dt - timedelta(days=30))
    r = await session.execute(
        select(HealthSampleModel)
        .where(
            HealthSampleModel.user_id == user_id,
            HealthSampleModel.sample_type == type,
            HealthSampleModel.recorded_at >= from_dt,
            HealthSampleModel.recorded_at <= to_dt,
        )
        .order_by(HealthSampleModel.recorded_at)
    )
    return [
        {"value": m.value, "unit": m.unit, "recorded_at": m.recorded_at.isoformat()}
        for m in r.scalars()
    ]


@router.post("/pairing-code")
async def create_pairing_code(user_id: UUID = Depends(get_current_user_id), session: AsyncSession = Depends(get_session)):
    code = secrets.token_hex(3).upper()
    expires = datetime.now(timezone.utc) + timedelta(minutes=15)
    session.add(DevicePairingModel(user_id=user_id, device_token_hash="", pairing_code=code, expires_at=expires))
    await session.commit()
    return {"code": code, "expires_at": expires.isoformat()}


class PairRequest(BaseModel):
    code: str
    device_name: str = "iPhone"


@router.post("/auth/pair")
async def pair_device(body: PairRequest, session: AsyncSession = Depends(get_session)):
    r = await session.execute(
        select(DevicePairingModel).where(
            DevicePairingModel.pairing_code == body.code.upper(),
            DevicePairingModel.expires_at > datetime.now(timezone.utc),
        )
    )
    m = r.scalar_one_or_none()
    if not m:
        raise HTTPException(410, "Code expired or invalid")
    token = secrets.token_urlsafe(32)
    m.device_token_hash = token
    m.pairing_code = None
    await session.commit()
    return {"device_token": token, "user_id": str(m.user_id)}


# ---------------------------------------------------------------------------
# Garmin integration
# ---------------------------------------------------------------------------

_GARMIN_PENDING: dict[str, tuple[str, str, UUID]] = {}  # oauth_token → (secret, state, user_id)


@router.get("/garmin/status")
async def garmin_status(
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    r = await session.execute(select(GarminConnectionModel).where(GarminConnectionModel.user_id == user_id))
    conn = r.scalar_one_or_none()
    return {
        "configured": garmin_client.is_configured(),
        "connected": conn is not None,
        "last_synced_at": conn.last_synced_at.isoformat() if conn and conn.last_synced_at else None,
        "garmin_user_id": conn.garmin_user_id if conn else None,
    }


@router.post("/garmin/connect")
async def garmin_connect(user_id: UUID = Depends(get_current_user_id)):
    """Step 1: returns the URL the user must open to authorize Garmin."""
    if not garmin_client.is_configured():
        raise HTTPException(
            501,
            "Garmin OAuth not configured. Set GARMIN_CONSUMER_KEY and GARMIN_CONSUMER_SECRET in .envrc.local",
        )
    try:
        tok, secret = await garmin_client.request_token()
    except Exception as e:
        raise HTTPException(502, f"Garmin request_token failed: {e}") from e
    state = secrets.token_hex(8)
    _GARMIN_PENDING[tok] = (secret, state, user_id)
    return {"authorize_url": garmin_client.authorize_url(tok), "state": state}


@router.get("/garmin/callback")
async def garmin_callback(
    oauth_token: str,
    oauth_verifier: str,
    session: AsyncSession = Depends(get_session),
):
    """OAuth redirect target. Garmin calls this once the user approves."""
    pending = _GARMIN_PENDING.pop(oauth_token, None)
    if not pending:
        raise HTTPException(400, "Unknown OAuth state — initiate the flow again")
    secret, _state, user_id = pending
    try:
        access_token, access_secret = await garmin_client.access_token(oauth_token, secret, oauth_verifier)
    except Exception as e:
        raise HTTPException(502, f"Garmin access_token failed: {e}") from e

    r = await session.execute(select(GarminConnectionModel).where(GarminConnectionModel.user_id == user_id))
    existing = r.scalar_one_or_none()
    if existing:
        existing.access_token = access_token
        existing.access_token_secret = access_secret
    else:
        session.add(
            GarminConnectionModel(
                user_id=user_id,
                access_token=access_token,
                access_token_secret=access_secret,
            )
        )
    await session.commit()

    from fastapi.responses import RedirectResponse

    return RedirectResponse(f"{settings.public_app_url}/health?garmin=connected")


@router.post("/garmin/disconnect")
async def garmin_disconnect(
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    r = await session.execute(select(GarminConnectionModel).where(GarminConnectionModel.user_id == user_id))
    conn = r.scalar_one_or_none()
    if conn:
        await session.delete(conn)
        await session.commit()
    return {"ok": True}


@router.post("/garmin/sync")
async def garmin_sync(
    days: int = 7,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Pull recent Garmin daily summaries and store as health samples."""
    r = await session.execute(select(GarminConnectionModel).where(GarminConnectionModel.user_id == user_id))
    conn = r.scalar_one_or_none()
    if not conn:
        raise HTTPException(404, "Garmin not connected")
    try:
        summaries = await garmin_client.fetch_daily_summaries(
            conn.access_token, conn.access_token_secret, days=days
        )
    except Exception as e:
        raise HTTPException(502, f"Garmin API error: {e}") from e

    ingested = 0
    for summary in summaries:
        for sample in daily_summary_to_samples(summary):
            session.add(
                HealthSampleModel(
                    user_id=user_id,
                    sample_type=sample["sample_type"],
                    value=sample["value"],
                    unit=sample["unit"],
                    recorded_at=sample["recorded_at"],
                    source=sample["source"],
                )
            )
            ingested += 1
    conn.last_synced_at = datetime.now(timezone.utc)
    await session.commit()
    return {"ingested": ingested, "days": days, "source": "garmin"}


@router.post("/garmin/activity")
async def garmin_upload_activity(
    file: UploadFile,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Upload a Garmin activity file (TCX or FIT).

    We accept whatever Garmin Connect lets you download for that activity —
    both "Export to TCX" and "Export Original" (FIT) work. The parser
    extracts duration / distance / kcal / avg HR.
    """
    raw = await file.read()
    if not raw:
        raise HTTPException(400, "Empty file")
    workout = parse_activity_file(raw, file.filename or "")
    if not workout:
        raise HTTPException(
            415,
            "Could not parse this file. Supported formats: TCX, FIT. "
            "From the activity in Garmin Connect, use any export option that produces a .tcx or .fit file.",
        )

    when = workout["started_at"] or datetime.now(timezone.utc)
    samples_added = 0
    if workout["kcal"]:
        session.add(
            HealthSampleModel(
                user_id=user_id,
                sample_type="active_energy",
                value=float(workout["kcal"]),
                unit="kcal",
                recorded_at=when,
                source="garmin",
                metadata_json={"sport": workout["sport"], "duration_s": workout["duration_s"]},
            )
        )
        samples_added += 1
    if workout["avg_hr"]:
        session.add(
            HealthSampleModel(
                user_id=user_id,
                sample_type="heart_rate",
                value=float(workout["avg_hr"]),
                unit="bpm",
                recorded_at=when,
                source="garmin",
                metadata_json={"sport": workout["sport"]},
            )
        )
        samples_added += 1
    await session.commit()
    return {"sport": workout["sport"], "samples": samples_added, **{k: v for k, v in workout.items() if k != "started_at"}, "started_at": when.isoformat()}
