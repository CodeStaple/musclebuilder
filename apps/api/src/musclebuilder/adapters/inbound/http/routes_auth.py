from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import (
    create_access_token,
    create_refresh_token,
    decode_token,
)
from musclebuilder.adapters.outbound.db.repositories import SqlUserRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.config import settings

router = APIRouter(prefix="/auth", tags=["auth"])
pwd = CryptContext(schemes=["argon2"], deprecated="auto")


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


@router.post("/signup", response_model=TokenResponse)
async def signup(body: SignupRequest, session: AsyncSession = Depends(get_session)):
    repo = SqlUserRepo(session)
    existing = await repo.get_by_email(body.email)
    if existing:
        raise HTTPException(400, "Email already registered")
    user = await repo.create(body.email, pwd.hash(body.password), body.name)
    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, session: AsyncSession = Depends(get_session)):
    repo = SqlUserRepo(session)
    result = await repo.get_by_email(body.email)
    if not result or not pwd.verify(body.password, result[1]):
        raise HTTPException(401, "Invalid credentials")
    user = result[0]
    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


class RefreshRequest(BaseModel):
    refresh_token: str


@router.post("/refresh", response_model=TokenResponse)
async def refresh(body: RefreshRequest):
    payload = decode_token(body.refresh_token, settings.refresh_token_secret)
    if payload.get("type") != "refresh":
        raise HTTPException(401, "Invalid refresh token")
    uid = UUID(payload["sub"])
    return TokenResponse(
        access_token=create_access_token(uid),
        refresh_token=create_refresh_token(uid),
    )
