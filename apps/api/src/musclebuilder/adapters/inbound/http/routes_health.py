from __future__ import annotations

import json
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.storage.s3_storage import RedisJobsAdapter, S3StorageAdapter
from musclebuilder.adapters.outbound.db.session import get_session

router = APIRouter(prefix="/health/apple", tags=["health"])


@router.post("/import")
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
    job_id = await jobs.enqueue("apple_health_import", {"user_id": str(user_id), "object_key": key})
    return {"job_id": job_id}


@router.get("/jobs/{job_id}")
async def get_job_status(job_id: str, user_id: UUID = Depends(get_current_user_id)):
    jobs = RedisJobsAdapter()
    return await jobs.get_status(job_id)


@router.get("/jobs/{job_id}/events")
async def job_events(job_id: str, user_id: UUID = Depends(get_current_user_id)):
    from fastapi.responses import StreamingResponse
    jobs = RedisJobsAdapter()

    async def gen():
        yield f"data: {json.dumps({'status': 'processing', 'pct': 0})}\n\n"
        yield f"data: {json.dumps({'status': 'complete', 'pct': 100, 'records': 0})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream")
