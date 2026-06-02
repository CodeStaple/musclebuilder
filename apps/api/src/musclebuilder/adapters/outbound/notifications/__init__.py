"""Shared notifications service: web-push (VAPID) + APNs.

Senders degrade gracefully when their optional dependency / credentials are
absent so the rest of the app keeps working in dev. The same `NotificationDevice`
rows back both the web PWA and the native iOS client (WS7).
"""

from __future__ import annotations

import json

import structlog

from musclebuilder.config import settings

logger = structlog.get_logger()

# Deep-link contract for push reminders. The service worker (apps/web/public/sw.js)
# routes a notification click to `data.url`, so every reminder payload SHOULD set
# `url` to one of these so taps land on the right surface.
REMINDER_URLS: dict[str, str] = {
    "checkin": "/progress",          # daily readiness check-in reminder
    "streak_at_risk": "/workouts/new",  # train today to keep the streak
    "rest_done": "/workouts/new",    # rest timer elapsed -> back to the active session
    "newsletter": "/",               # generic daily digest
}


def reminder_payload(kind: str, title: str, body: str) -> dict:
    """Build a push payload with the correct deep-link url for a reminder kind."""
    return {"title": title, "body": body, "url": REMINDER_URLS.get(kind, "/")}


def web_push_configured() -> bool:
    return bool(settings.vapid_public_key and settings.vapid_private_key)


def apns_configured() -> bool:
    return bool(settings.apns_key_p8 and settings.apns_key_id and settings.apns_team_id)


def send_web_push(subscription: dict, payload: dict) -> bool:
    """Send a single web-push message. Returns True on success.

    `subscription` = {"endpoint", "keys": {"p256dh", "auth"}}.
    """
    if not web_push_configured():
        logger.info("web_push_skipped_not_configured")
        return False
    try:
        from pywebpush import webpush  # lazy import
    except ImportError:
        logger.warning("pywebpush_not_installed")
        return False
    try:
        webpush(
            subscription_info=subscription,
            data=json.dumps(payload),
            vapid_private_key=settings.vapid_private_key,
            vapid_claims={"sub": settings.vapid_subject},
        )
        return True
    except Exception as exc:  # noqa: BLE001 - log + report failure to caller
        # 404/410 means the subscription is gone; caller may prune it.
        logger.info("web_push_failed", error=str(exc))
        return False


def send_apns(device_token: str, payload: dict) -> bool:
    """Send an APNs alert. Stubbed unless APNs credentials are configured.

    Real delivery (token-based JWT auth via the .p8 key) is wired in the iOS
    workstream once an Apple Developer account + key exist.
    """
    if not apns_configured():
        logger.info("apns_skipped_not_configured")
        return False
    logger.info("apns_send_requested", token=device_token[:8] + "...")
    # NOTE: token-based HTTP/2 APNs delivery added with the iOS release.
    return False
