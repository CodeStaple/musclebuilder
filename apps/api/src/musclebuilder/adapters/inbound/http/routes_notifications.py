from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlNotificationDeviceRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.adapters.outbound import notifications
from musclebuilder.config import settings

push_router = APIRouter(prefix="/push", tags=["notifications"])
devices_router = APIRouter(prefix="/me/devices", tags=["notifications"])


@push_router.get("/vapid-public-key")
async def vapid_public_key():
    return {"public_key": settings.vapid_public_key, "configured": notifications.web_push_configured()}


class WebPushKeys(BaseModel):
    p256dh: str
    auth: str


class RegisterDeviceRequest(BaseModel):
    platform: str  # "web" | "ios"
    # web-push
    endpoint: str | None = None
    keys: WebPushKeys | None = None
    # ios
    apns_token: str | None = None


@devices_router.post("")
async def register_device(
    body: RegisterDeviceRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlNotificationDeviceRepo(session)
    device_id = await repo.register(
        user_id,
        body.platform,
        endpoint=body.endpoint,
        p256dh=body.keys.p256dh if body.keys else None,
        auth=body.keys.auth if body.keys else None,
        apns_token=body.apns_token,
    )
    return {"id": str(device_id), "platform": body.platform}


@devices_router.get("")
async def list_devices(
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlNotificationDeviceRepo(session)
    return await repo.list_for_user(user_id)


class UnregisterRequest(BaseModel):
    endpoint: str | None = None
    apns_token: str | None = None


@devices_router.delete("")
async def unregister_device(
    body: UnregisterRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    repo = SqlNotificationDeviceRepo(session)
    ok = await repo.delete(user_id, body.endpoint, body.apns_token)
    return {"ok": ok}


class TestPushRequest(BaseModel):
    title: str = "MuscleBuilder"
    body: str = "Test notification"


@devices_router.post("/test")
async def send_test_push(
    body: TestPushRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Fan out a test notification to all of the user's registered devices."""
    repo = SqlNotificationDeviceRepo(session)
    devices = await repo.list_for_user(user_id)
    payload = {"title": body.title, "body": body.body, "url": "/"}
    sent = 0
    for d in devices:
        if d["platform"] == "web":
            if notifications.send_web_push(d["subscription"], payload):
                sent += 1
        elif d["platform"] == "ios":
            if notifications.send_apns(d["apns_token"], payload):
                sent += 1
    return {"devices": len(devices), "sent": sent}
