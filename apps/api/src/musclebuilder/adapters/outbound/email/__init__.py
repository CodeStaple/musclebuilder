"""SMTP email adapter.

Provider-agnostic: point SMTP_HOST at MailHog in dev or any SMTP relay in prod.
Swapping to Resend/SES later is just another EmailSender implementation. Sends
degrade to a logged no-op when SMTP is unconfigured so the rest of the app keeps
working (mirrors the notifications adapter).
"""

from __future__ import annotations

from email.message import EmailMessage

import structlog

from musclebuilder.config import settings

logger = structlog.get_logger()


def email_configured() -> bool:
    return bool(settings.smtp_host)


class SmtpEmailSender:
    async def send(
        self,
        to: str,
        subject: str,
        html: str,
        text: str,
        *,
        list_unsubscribe: str | None = None,
    ) -> bool:
        if not email_configured():
            logger.info("email_skipped_not_configured", to=to)
            return False
        try:
            import aiosmtplib  # lazy import
        except ImportError:
            logger.warning("aiosmtplib_not_installed")
            return False

        msg = EmailMessage()
        msg["From"] = f"{settings.smtp_from_name} <{settings.smtp_from_email}>"
        msg["To"] = to
        msg["Subject"] = subject
        if list_unsubscribe:
            # RFC 8058: enables native one-click unsubscribe in mail clients.
            msg["List-Unsubscribe"] = f"<{list_unsubscribe}>"
            msg["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
        msg.set_content(text)
        msg.add_alternative(html, subtype="html")

        try:
            await aiosmtplib.send(
                msg,
                hostname=settings.smtp_host,
                port=settings.smtp_port,
                username=settings.smtp_user or None,
                password=settings.smtp_password or None,
                start_tls=settings.smtp_use_tls,
            )
            return True
        except Exception as exc:  # noqa: BLE001 - log + report failure to caller
            logger.info("email_send_failed", to=to, error=str(exc))
            return False
