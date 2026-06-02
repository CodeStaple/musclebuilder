"""Auth0 access-token verification + just-in-time user provisioning.

Auth0 is the source of truth for identity. The API never issues user tokens
itself; it validates the RS256 access tokens minted by Auth0 (verifying the
signature against the tenant JWKS, plus audience/issuer/expiry) and maps the
token ``sub`` onto a local ``users`` row, creating it on first sight.
"""

from __future__ import annotations

from uuid import UUID

import httpx
import jwt
from fastapi import HTTPException, status
from jwt import PyJWKClient
from starlette.concurrency import run_in_threadpool

from musclebuilder.adapters.outbound.db.repositories import SqlUserRepo
from musclebuilder.adapters.outbound.db.session import SessionLocal
from musclebuilder.config import settings


class Auth0Verifier:
    """Caches the tenant JWKS and verifies incoming access tokens."""

    def __init__(self) -> None:
        self._jwks_client: PyJWKClient | None = None

    @property
    def issuer(self) -> str:
        return settings.auth0_issuer or f"https://{settings.auth0_domain}/"

    def _client(self) -> PyJWKClient:
        if not settings.auth0_domain:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Auth0 is not configured (set AUTH0_DOMAIN/AUTH0_AUDIENCE)",
            )
        if self._jwks_client is None:
            self._jwks_client = PyJWKClient(
                f"https://{settings.auth0_domain}/.well-known/jwks.json",
                cache_keys=True,
            )
        return self._jwks_client

    def _verify_sync(self, token: str) -> dict:
        signing_key = self._client().get_signing_key_from_jwt(token).key
        return jwt.decode(
            token,
            signing_key,
            algorithms=[settings.auth0_algorithms],
            audience=settings.auth0_audience,
            issuer=self.issuer,
        )

    async def verify(self, token: str) -> dict:
        # JWKS lookup / signature verification are blocking; keep the event loop
        # free by running them in a worker thread.
        try:
            return await run_in_threadpool(self._verify_sync, token)
        except jwt.PyJWTError as e:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid Auth0 token",
            ) from e


auth0_verifier = Auth0Verifier()


def _claim(claims: dict, key: str) -> str | None:
    """Read a standard or namespaced custom claim (Auth0 Action convention)."""
    ns = settings.auth0_claims_namespace
    return claims.get(key) or claims.get(f"{ns}{key}")


async def _fetch_userinfo(token: str) -> dict:
    """Fallback for profile data when access-token claims omit email/name."""
    url = f"https://{settings.auth0_domain}/userinfo"
    async with httpx.AsyncClient(timeout=5.0) as client:
        resp = await client.get(url, headers={"Authorization": f"Bearer {token}"})
    if resp.status_code != 200:
        return {}
    return resp.json()


async def provision_user_id(claims: dict, token: str) -> UUID:
    """Map an Auth0 identity to a local user id, creating/linking as needed."""
    sub = claims.get("sub")
    if not sub:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token missing subject")

    async with SessionLocal() as session:
        repo = SqlUserRepo(session)
        user = await repo.get_by_auth0_sub(sub)
        if user and user.id:
            return user.id

        email = _claim(claims, "email")
        name = _claim(claims, "name")
        if not email or not name:
            info = await _fetch_userinfo(token)
            email = email or info.get("email")
            name = name or info.get("name") or info.get("nickname")

        # Link an existing local account by email (e.g. migrated user) instead
        # of orphaning their data behind a brand-new row.
        if email:
            existing = await repo.get_by_email(email)
            if existing:
                linked = await repo.link_auth0(existing[0].id, sub)
                return linked.id

        created = await repo.create_from_auth0(
            auth0_sub=sub,
            email=email or f"{sub}@users.noreply.musclebuilder.app",
            name=name or "Athlete",
        )
        return created.id
