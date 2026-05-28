"""Garmin Health API client (OAuth 1.0a).

Garmin requires a partner account (https://developer.garmin.com/health-api/).
Once you receive your consumer key/secret, set:

    GARMIN_CONSUMER_KEY
    GARMIN_CONSUMER_SECRET
    GARMIN_CALLBACK_URL (defaults to /health/garmin/callback)

The client uses the standard Garmin OAuth 1.0a flow:
  1. POST /oauth-service/oauth/request_token (server-side)
  2. Redirect user to https://connect.garmin.com/oauthConfirm?oauth_token=...
  3. Callback receives oauth_verifier
  4. POST /oauth-service/oauth/access_token → store access_token + secret
  5. Use access_token to call /wellness-api/rest/* and /activity-api/rest/*

This module returns no-op stubs when credentials are missing so the API can
still start in dev mode; the routes surface clear errors when called.
"""
from __future__ import annotations

import time
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qsl, urlencode

import httpx

from musclebuilder.config import settings

REQUEST_TOKEN_URL = "https://connectapi.garmin.com/oauth-service/oauth/request_token"
AUTHORIZE_URL = "https://connect.garmin.com/oauthConfirm"
ACCESS_TOKEN_URL = "https://connectapi.garmin.com/oauth-service/oauth/access_token"
WELLNESS_BASE = "https://apis.garmin.com/wellness-api/rest"


def is_configured() -> bool:
    return bool(settings.garmin_consumer_key and settings.garmin_consumer_secret)


class _OAuthAuth(httpx.Auth):
    """Minimal OAuth 1.0a HMAC-SHA1 signer for Garmin endpoints."""

    requires_request_body = True

    def __init__(self, token: str = "", token_secret: str = "", oauth_verifier: str | None = None):
        self.token = token
        self.token_secret = token_secret
        self.oauth_verifier = oauth_verifier

    def auth_flow(self, request: httpx.Request):  # type: ignore[override]
        import base64
        import hashlib
        import hmac
        import secrets
        from urllib.parse import quote, urlparse, urlunparse

        params = {
            "oauth_consumer_key": settings.garmin_consumer_key,
            "oauth_nonce": secrets.token_hex(16),
            "oauth_signature_method": "HMAC-SHA1",
            "oauth_timestamp": str(int(time.time())),
            "oauth_version": "1.0",
        }
        if self.token:
            params["oauth_token"] = self.token
        if self.oauth_verifier:
            params["oauth_verifier"] = self.oauth_verifier
        if "oauth_callback" not in params and not self.token:
            params["oauth_callback"] = settings.garmin_callback_url

        parsed = urlparse(str(request.url))
        query_params = dict(parse_qsl(parsed.query))
        all_params = {**params, **query_params}
        if request.headers.get("content-type", "").startswith("application/x-www-form-urlencoded"):
            body = request.content.decode() if request.content else ""
            all_params.update(dict(parse_qsl(body)))

        sorted_items = sorted(all_params.items())
        param_string = "&".join(f"{quote(k, safe='')}={quote(v, safe='')}" for k, v in sorted_items)
        base_url = urlunparse((parsed.scheme, parsed.netloc, parsed.path, "", "", ""))
        base_string = "&".join([request.method.upper(), quote(base_url, safe=""), quote(param_string, safe="")])
        signing_key = f"{quote(settings.garmin_consumer_secret, safe='')}&{quote(self.token_secret, safe='')}"
        digest = hmac.new(signing_key.encode(), base_string.encode(), hashlib.sha1).digest()
        params["oauth_signature"] = base64.b64encode(digest).decode()

        header_parts = ", ".join(f'{quote(k, safe="")}="{quote(v, safe="")}"' for k, v in params.items())
        request.headers["Authorization"] = f"OAuth {header_parts}"
        yield request


async def request_token() -> tuple[str, str]:
    """Step 1 of Garmin OAuth: obtain a temporary request token."""
    if not is_configured():
        raise RuntimeError("Garmin OAuth not configured")
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.post(REQUEST_TOKEN_URL, auth=_OAuthAuth())
        r.raise_for_status()
        data = dict(parse_qsl(r.text))
    return data["oauth_token"], data["oauth_token_secret"]


def authorize_url(oauth_token: str) -> str:
    return f"{AUTHORIZE_URL}?{urlencode({'oauth_token': oauth_token})}"


async def access_token(temp_token: str, temp_secret: str, verifier: str) -> tuple[str, str]:
    """Step 4 of Garmin OAuth: exchange verifier for long-lived access token."""
    if not is_configured():
        raise RuntimeError("Garmin OAuth not configured")
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.post(
            ACCESS_TOKEN_URL,
            auth=_OAuthAuth(token=temp_token, token_secret=temp_secret, oauth_verifier=verifier),
        )
        r.raise_for_status()
        data = dict(parse_qsl(r.text))
    return data["oauth_token"], data["oauth_token_secret"]


async def fetch_daily_summaries(access_token_: str, access_secret: str, days: int = 7) -> list[dict]:
    """Pull recent daily summaries from Garmin Wellness API (steps, HR, etc.)."""
    if not is_configured():
        return []
    end = int(time.time())
    start = int((datetime.now(timezone.utc) - timedelta(days=days)).timestamp())
    auth = _OAuthAuth(token=access_token_, token_secret=access_secret)
    async with httpx.AsyncClient(timeout=20) as client:
        r = await client.get(
            f"{WELLNESS_BASE}/dailies",
            params={"uploadStartTimeInSeconds": start, "uploadEndTimeInSeconds": end},
            auth=auth,
        )
        r.raise_for_status()
        return r.json() if r.headers.get("content-type", "").startswith("application/json") else []
