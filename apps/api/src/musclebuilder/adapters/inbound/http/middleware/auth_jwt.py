"""FastAPI auth dependencies.

User identity comes from Auth0 access tokens (see ``auth0.py``). This module
keeps the historically-imported dependency names (``get_current_user_id`` and
``get_user_id_from_device_or_jwt``) so route modules don't need to change.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from musclebuilder.adapters.inbound.http.middleware.auth0 import (
    auth0_verifier,
    provision_user_id,
)

security = HTTPBearer(auto_error=False)


async def get_current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> UUID:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    claims = await auth0_verifier.verify(credentials.credentials)
    return await provision_user_id(claims, credentials.credentials)


async def get_user_id_from_device_or_jwt(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> UUID:
    """Accept Auth0 access tokens or iOS device pairing tokens on /health/live/batch."""
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    token = credentials.credentials
    try:
        claims = await auth0_verifier.verify(token)
        return await provision_user_id(claims, token)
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
