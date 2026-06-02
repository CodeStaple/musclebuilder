from __future__ import annotations

from typing import Protocol


class EmailSender(Protocol):
    """Outbound port for transactional email (e.g. the daily newsletter)."""

    async def send(
        self,
        to: str,
        subject: str,
        html: str,
        text: str,
        *,
        list_unsubscribe: str | None = None,
    ) -> bool:
        ...
