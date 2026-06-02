from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlApiTokenRepo
from musclebuilder.adapters.outbound.db.session import get_session

router = APIRouter(prefix="/me/api-tokens", tags=["api-tokens"])


class CreateTokenRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    expires_at: datetime | None = None


class TokenMeta(BaseModel):
    id: UUID
    name: str
    prefix: str
    created_at: datetime | None = None
    last_used_at: datetime | None = None
    expires_at: datetime | None = None


class CreateTokenResponse(TokenMeta):
    # The full secret — returned exactly once, on creation.
    token: str


@router.get("", response_model=list[TokenMeta])
async def list_tokens(
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    tokens = await SqlApiTokenRepo(session).list_for_user(user_id)
    return [
        TokenMeta(
            id=t.id, name=t.name, prefix=t.prefix,
            created_at=t.created_at, last_used_at=t.last_used_at, expires_at=t.expires_at,
        )
        for t in tokens
    ]


@router.post("", response_model=CreateTokenResponse, status_code=201)
async def create_token(
    body: CreateTokenRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    meta, plaintext = await SqlApiTokenRepo(session).create(
        user_id, body.name, expires_at=body.expires_at
    )
    return CreateTokenResponse(
        id=meta.id, name=meta.name, prefix=meta.prefix,
        created_at=meta.created_at, last_used_at=meta.last_used_at, expires_at=meta.expires_at,
        token=plaintext,
    )


@router.delete("/{token_id}", status_code=204)
async def revoke_token(
    token_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    ok = await SqlApiTokenRepo(session).revoke(user_id, token_id)
    if not ok:
        raise HTTPException(404, "Token not found")
    return None
