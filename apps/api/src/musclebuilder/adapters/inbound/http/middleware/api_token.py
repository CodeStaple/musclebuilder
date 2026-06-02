"""Auth dependency for the external CRUD API (``/v1``).

External clients authenticate with a personal API token minted in-platform
(``Authorization: Bearer mb_...``). This is intentionally separate from the
Auth0 user-session flow used by the first-party apps.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from musclebuilder.adapters.outbound.db.repositories import SqlApiTokenRepo
from musclebuilder.adapters.outbound.db.session import SessionLocal

api_token_security = HTTPBearer(auto_error=False, description="Personal API token (mb_...)")


async def get_api_token_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(api_token_security),
) -> UUID:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="API token required")
    async with SessionLocal() as session:
        user_id = await SqlApiTokenRepo(session).authenticate(credentials.credentials)
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired API token")
    return user_id
