"""arq worker settings."""

from __future__ import annotations

import json
import tempfile
import zipfile
from pathlib import Path
from uuid import UUID

import structlog
from arq.connections import RedisSettings
from arq.cron import cron

from musclebuilder.config import settings

logger = structlog.get_logger()


async def apple_health_import(ctx, payload: dict):
    """Stream-parse an uploaded Apple Health export.zip and ingest samples."""
    from musclebuilder.adapters.outbound.db.models import (
        ExternalStimulusModel,
        HealthImportModel,
        HealthSampleModel,
    )
    from musclebuilder.adapters.outbound.db.session import SessionLocal
    from musclebuilder.adapters.outbound.storage.s3_storage import RedisJobsAdapter, S3StorageAdapter
    from musclebuilder.application.apple_health_ingest import (
        _parse_dt,
        parse_apple_health_samples,
        parse_apple_health_workouts,
    )

    user_id = UUID(payload["user_id"])
    object_key: str = payload["object_key"]
    job_id: str = payload.get("job_id", "")

    storage = S3StorageAdapter()
    jobs = RedisJobsAdapter()

    async def publish(status: str, **extra):
        if not job_id:
            return
        await jobs.redis.publish(f"job:{job_id}:events", json.dumps({"status": status, **extra}))
        await jobs.redis.hset(f"job:{job_id}", mapping={"status": status, **{k: str(v) for k, v in extra.items()}})

    try:
        await publish("downloading", pct=5)
        data = await storage.download(object_key)
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            archive = tmp_path / "export.zip"
            archive.write_bytes(data)
            xml_candidates: list[Path] = []
            try:
                with zipfile.ZipFile(archive) as zf:
                    zf.extractall(tmp_path)
                    xml_candidates = [tmp_path / n for n in zf.namelist() if n.endswith("export.xml")]
            except zipfile.BadZipFile:
                # Maybe the user uploaded export.xml directly.
                xml_candidates = [archive]
            if not xml_candidates:
                await publish("error", message="No export.xml found in archive")
                return {"status": "error", "records": 0}
            xml_path = xml_candidates[0]

            await publish("parsing", pct=20)
            count = 0
            BATCH_SIZE = 500
            batch: list[HealthSampleModel] = []
            async with SessionLocal() as session:
                imp = HealthImportModel(user_id=user_id, source="apple_health", object_key=object_key, status="running")
                session.add(imp)
                await session.commit()

                for sample in parse_apple_health_samples(str(xml_path)):
                    batch.append(
                        HealthSampleModel(
                            user_id=user_id,
                            sample_type=sample["sample_type"],
                            value=sample["value"],
                            unit=sample["unit"],
                            recorded_at=sample["recorded_at"],
                            source=sample["source"],
                        )
                    )
                    count += 1
                    if len(batch) >= BATCH_SIZE:
                        session.add_all(batch)
                        await session.commit()
                        batch.clear()
                        if count % 5000 == 0:
                            await publish("parsing", pct=min(80, 20 + count // 500), records=count)
                if batch:
                    session.add_all(batch)
                    await session.commit()

                # Feed HealthKit workouts into the recovery heatmap as external
                # stimulus (previously parsed map existed but was never persisted).
                await publish("workouts", pct=85, records=count)
                workout_rows = 0
                for w in parse_apple_health_workouts(str(xml_path)):
                    recorded = _parse_dt(w.get("start")) or _parse_dt(w.get("end"))
                    if not recorded:
                        continue
                    session.add(
                        ExternalStimulusModel(
                            user_id=user_id,
                            recorded_at=recorded,
                            source="apple_health",
                            activity=w.get("activity"),
                            stimulus=w.get("stimulus") or {},
                        )
                    )
                    workout_rows += 1
                    if workout_rows % BATCH_SIZE == 0:
                        await session.commit()
                await session.commit()

                imp.records_count = count
                imp.status = "complete"
                await session.commit()

            await publish("complete", pct=100, records=count)
            return {"status": "complete", "records": count, "workouts": workout_rows}
    except Exception as exc:
        logger.exception("apple_health_import_failed")
        await publish("error", message=str(exc))
        return {"status": "error", "error": str(exc)}


async def send_daily_newsletters(ctx):
    """Hourly: send the daily email to opted-in users whose local send-hour is
    now and who haven't been sent today (per their local date)."""
    from datetime import datetime
    from zoneinfo import ZoneInfo

    from musclebuilder.adapters.outbound.db.repositories import SqlNewsletterRepo
    from musclebuilder.adapters.outbound.db.session import SessionLocal
    from musclebuilder.adapters.outbound.email import SmtpEmailSender, email_configured
    from musclebuilder.application.newsletter import should_send_now
    from musclebuilder.application.newsletter_compose import send_newsletter_for_user

    if not email_configured():
        logger.info("newsletter_cron_skipped_no_smtp")
        return {"status": "skipped", "sent": 0}

    sender = SmtpEmailSender()
    async with SessionLocal() as session:
        prefs_list = await SqlNewsletterRepo(session).list_enabled()

    sent = 0
    considered = 0
    for prefs in prefs_list:
        try:
            tz = ZoneInfo(prefs.timezone)
        except Exception:  # noqa: BLE001 - bad tz string -> treat as UTC
            tz = ZoneInfo("UTC")
        local_dt = datetime.now(tz)
        if local_dt.hour != prefs.send_hour:
            continue
        considered += 1
        # Fresh session per user so one failure can't poison the batch.
        async with SessionLocal() as session:
            repo = SqlNewsletterRepo(session)
            already = await repo.already_sent(prefs.user_id, local_dt.date())
            if not should_send_now(
                send_hour=prefs.send_hour, local_hour=local_dt.hour, already_sent_today=already
            ):
                continue
            try:
                ok = await send_newsletter_for_user(
                    session, sender, prefs.user_id, prefs, local_dt=local_dt
                )
            except Exception:  # noqa: BLE001 - never abort the batch on one user
                logger.exception("newsletter_send_failed", user_id=str(prefs.user_id))
                ok = False
            if ok:
                await repo.mark_sent(prefs.user_id, local_dt.date())
                sent += 1

    logger.info("newsletter_cron_complete", considered=considered, sent=sent)
    return {"status": "complete", "considered": considered, "sent": sent}


async def chat_summarizer(ctx, payload: dict):
    return {"status": "complete"}


async def photo_thumbnail(ctx, payload: dict):
    return {"status": "complete"}


async def purge_soft_deleted(ctx):
    return {"status": "complete"}


async def _worker_startup(ctx):
    """Self-heal arq:queue if a previous version of the code wrote a LIST to it."""
    import redis.asyncio as aioredis

    r = aioredis.from_url(settings.redis_url)
    try:
        key_type = await r.type("arq:queue")
        if isinstance(key_type, bytes):
            key_type = key_type.decode()
        if key_type not in ("zset", "none"):
            logger.warning("repairing_arq_queue", found_type=key_type)
            await r.delete("arq:queue")
    finally:
        await r.aclose()


class WorkerSettings:
    redis_settings = RedisSettings.from_dsn(settings.redis_url)
    functions = [
        apple_health_import,
        chat_summarizer,
        photo_thumbnail,
        purge_soft_deleted,
        send_daily_newsletters,
    ]
    cron_jobs = [cron(send_daily_newsletters, minute=0)]
    on_startup = _worker_startup
    allow_abort_jobs = True
    max_jobs = 4
    # Record liveness to Redis every 30s so the container healthcheck
    # (`arq ... --check`) reflects recent health rather than the 1h default.
    health_check_interval = 30
