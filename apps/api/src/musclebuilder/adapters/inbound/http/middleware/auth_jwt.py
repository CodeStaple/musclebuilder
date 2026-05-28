from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from musclebuilder.config import settings

security = HTTPBearer(auto_error=False)


def create_access_token(user_id: UUID) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode({"sub": str(user_id), "exp": expire, "type": "access"}, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def create_refresh_token(user_id: UUID) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
    return jwt.encode({"sub": str(user_id), "exp": expire, "type": "refresh"}, settings.refresh_token_secret, algorithm=settings.jwt_algorithm)


def decode_token(token: str, secret: str) -> dict:
    try:
        return jwt.decode(token, secret, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from e


async def get_current_user_id(credentials: HTTPAuthorizationCredentials | None = Depends(security)) -> UUID:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    payload = decode_token(credentials.credentials, settings.jwt_secret)
    if payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
    return UUID(payload["sub"])


async def get_user_id_from_device_or_jwt(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> UUID:
    """Accept JWT access tokens or iOS device pairing tokens on /health/live/batch."""
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    token = credentials.credentials
    try:
        payload = decode_token(token, settings.jwt_secret)
        if payload.get("type") == "access":
            return UUID(payload["sub"])
    except HTTPException:
        pass
    from sqlalchemy import select
    from musclebuilder.adapters.outbound.db.models import DevicePairingModel
    from musclebuilder.adapters.outbound.db.session import SessionLocal

    async with SessionLocal() as session:
        r = await session.execute(
            select(DevicePairingModel).where(DevicePairingModel.device_token_hash == token).limit(1)
        )
        m = r.scalar_one_or_none()
        if m:
            return m.user_id
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid device or access token")
