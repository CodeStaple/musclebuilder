from __future__ import annotations

from typing import AsyncIterator, Protocol


class HealthImportPort(Protocol):
    async def import_file(self, user_id: str, object_key: str) -> AsyncIterator[dict]: ...
