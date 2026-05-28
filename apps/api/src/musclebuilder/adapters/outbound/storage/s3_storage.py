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
    def __init__(self):
        import redis.asyncio as aioredis
        self.redis = aioredis.from_url(settings.redis_url)

    async def enqueue(self, name: str, payload: dict) -> str:
        job_id = str(uuid.uuid4())
        await self.redis.hset(f"job:{job_id}", mapping={"name": name, "status": "pending", "payload": json.dumps(payload)})
        await self.redis.lpush("arq:queue", json.dumps({"job_id": job_id, "name": name, "payload": payload}))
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
