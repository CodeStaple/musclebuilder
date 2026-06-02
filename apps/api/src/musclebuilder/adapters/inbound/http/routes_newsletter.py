from __future__ import annotations

from datetime import datetime
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from musclebuilder.adapters.inbound.http.middleware.auth_jwt import get_current_user_id
from musclebuilder.adapters.outbound.db.repositories import SqlNewsletterRepo
from musclebuilder.adapters.outbound.db.session import get_session
from musclebuilder.adapters.outbound.email import SmtpEmailSender, email_configured
from musclebuilder.application.newsletter_compose import send_newsletter_for_user

router = APIRouter(prefix="/me/newsletter", tags=["newsletter"])
public_router = APIRouter(prefix="/newsletter", tags=["newsletter"])


class NewsletterPrefsResponse(BaseModel):
    enabled: bool
    send_hour: int
    timezone: str
    email_configured: bool


class NewsletterPrefsRequest(BaseModel):
    enabled: bool = False
    send_hour: int = Field(default=7, ge=0, le=23)
    timezone: str = "UTC"


@router.get("", response_model=NewsletterPrefsResponse)
async def get_newsletter_prefs(
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    prefs = await SqlNewsletterRepo(session).get_prefs(user_id)
    return NewsletterPrefsResponse(
        enabled=prefs.enabled if prefs else False,
        send_hour=prefs.send_hour if prefs else 7,
        timezone=prefs.timezone if prefs else "UTC",
        email_configured=email_configured(),
    )


@router.put("", response_model=NewsletterPrefsResponse)
async def update_newsletter_prefs(
    body: NewsletterPrefsRequest,
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    # Validate the timezone; fall back to UTC on an unknown IANA name.
    tz = body.timezone
    try:
        ZoneInfo(tz)
    except (ZoneInfoNotFoundError, ValueError):
        tz = "UTC"
    repo = SqlNewsletterRepo(session)
    prefs = await repo.upsert_prefs(user_id, enabled=body.enabled, send_hour=body.send_hour, timezone=tz)
    return NewsletterPrefsResponse(
        enabled=prefs.enabled,
        send_hour=prefs.send_hour,
        timezone=prefs.timezone,
        email_configured=email_configured(),
    )


@router.post("/test")
async def send_test_newsletter(
    user_id: UUID = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_session),
):
    """Send a preview to the current user right now (does not consume the daily
    idempotency guard, so it can be triggered repeatedly)."""
    repo = SqlNewsletterRepo(session)
    prefs = await repo.get_prefs(user_id)
    if prefs is None:
        # Ensure an unsubscribe token exists for the link, without enabling sends.
        prefs = await repo.upsert_prefs(user_id, enabled=False, send_hour=7, timezone="UTC")
    try:
        local_dt = datetime.now(ZoneInfo(prefs.timezone))
    except (ZoneInfoNotFoundError, ValueError):
        local_dt = datetime.now(ZoneInfo("UTC"))
    sent = await send_newsletter_for_user(
        session, SmtpEmailSender(), user_id, prefs, local_dt=local_dt
    )
    return {"sent": sent, "email_configured": email_configured()}


_UNSUB_PAGE = """<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MuscleBuilder</title></head>
<body style="margin:0;background:#09090b;color:#e4e4e7;font-family:-apple-system,Segoe UI,Roboto,sans-serif;">
<div style="max-width:420px;margin:80px auto;padding:24px;text-align:center;">
<p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#ef4444;">MuscleBuilder</p>
<h1 style="font-size:20px;">{heading}</h1>
<p style="color:#a1a1aa;font-size:14px;">{body}</p>
</div></body></html>"""


@public_router.get("/unsubscribe", response_class=HTMLResponse)
async def unsubscribe(token: str = "", session: AsyncSession = Depends(get_session)):
    ok = await SqlNewsletterRepo(session).disable_by_token(token) if token else False
    if ok:
        return HTMLResponse(
            _UNSUB_PAGE.format(
                heading="You're unsubscribed",
                body="You won't receive the daily email anymore. You can re-enable it anytime in Settings.",
            )
        )
    return HTMLResponse(
        _UNSUB_PAGE.format(
            heading="Link not recognized",
            body="This unsubscribe link is invalid or expired. Manage email in Settings.",
        ),
        status_code=404,
    )
