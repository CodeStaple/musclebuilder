"""arq worker settings."""

from arq.connections import RedisSettings

from musclebuilder.config import settings


async def apple_health_import(ctx, payload: dict):
    return {"status": "complete", "records": 0}


async def chat_summarizer(ctx, payload: dict):
    return {"status": "complete"}


async def photo_thumbnail(ctx, payload: dict):
    return {"status": "complete"}


async def purge_soft_deleted(ctx):
    return {"status": "complete"}


class WorkerSettings:
    redis_settings = RedisSettings.from_dsn(settings.redis_url)
    functions = [apple_health_import, chat_summarizer, photo_thumbnail, purge_soft_deleted]
    cron_jobs = []
