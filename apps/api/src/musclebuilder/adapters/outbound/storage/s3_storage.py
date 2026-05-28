from __future__ import annotations

import asyncio
import json
import uuid

import boto3
from botocore.client import Config

from musclebuilder.config import settings


class S3StorageAdapter:
    def __init__(self):
        self.client = boto3.client(
            "s3",
            endpoint_url=settings.s3_endpoint,
            aws_access_key_id=settings.s3_access_key,
            aws_secret_access_key=settings.s3_secret_key,
            config=Config(signature_version="s3v4"),
        )
        self.bucket = settings.s3_bucket
        self._ensure_bucket()

    def _ensure_bucket(self):
        try:
            self.client.head_bucket(Bucket=self.bucket)
        except Exception:
            try:
                self.client.create_bucket(Bucket=self.bucket)
            except Exception:
                pass

    async def upload(self, key: str, data: bytes, content_type: str) -> str:
        await asyncio.to_thread(
            self.client.put_object, Bucket=self.bucket, Key=key, Body=data, ContentType=content_type
        )
        return key

    async def download(self, key: str) -> bytes:
        resp = await asyncio.to_thread(self.client.get_object, Bucket=self.bucket, Key=key)
        return resp["Body"].read()

    async def signed_url(self, key: str, ttl: int = 60) -> str:
        return await asyncio.to_thread(
            self.client.generate_presigned_url,
            "get_object",
            Params={"Bucket": self.bucket, "Key": key},
            ExpiresIn=ttl,
        )

    async def delete(self, key: str) -> None:
        await asyncio.to_thread(self.client.delete_object, Bucket=self.bucket, Key=key)


class RedisJobsAdapter:
    """Bridge between the API and the arq background worker.

    Enqueue goes through arq's own pool (which writes to `arq:queue` as a zset
    using its expected schema), so the arq worker can dequeue jobs without
    type errors. We keep our own `job:{id}` hash for human-readable status
    that the SSE stream endpoint reads from.
    """

    def __init__(self):
        import redis.asyncio as aioredis
        self.redis = aioredis.from_url(settings.redis_url)
        self._arq_pool = None

    async def _arq(self):
        if self._arq_pool is None:
            from arq.connections import RedisSettings, create_pool
            self._arq_pool = await create_pool(RedisSettings.from_dsn(settings.redis_url))
        return self._arq_pool

    async def enqueue(self, name: str, payload: dict) -> str:
        """Enqueue an arq job. `payload` is passed as the second positional arg
        to the worker function (signature: `async def fn(ctx, payload: dict)`).
        """
        job_id = str(uuid.uuid4())
        # Stamp our own metadata hash first so SSE consumers can look it up.
        payload_with_job = {**payload, "job_id": job_id}
        await self.redis.hset(
            f"job:{job_id}",
            mapping={"name": name, "status": "pending", "payload": json.dumps(payload_with_job)},
        )
        pool = await self._arq()
        await pool.enqueue_job(name, payload_with_job, _job_id=job_id)
        return job_id

    async def get_status(self, job_id: str) -> dict:
        data = await self.redis.hgetall(f"job:{job_id}")
        return {k.decode(): v.decode() for k, v in data.items()} if data else {"status": "unknown"}

    async def stream_events(self, job_id: str):
        pubsub = self.redis.pubsub()
        await pubsub.subscribe(f"job:{job_id}:events")
        async for msg in pubsub.listen():
            if msg["type"] == "message":
                yield json.loads(msg["data"])
