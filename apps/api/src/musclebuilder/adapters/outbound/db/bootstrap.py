"""Bootstrap database schema via SQLAlchemy create_all."""

from __future__ import annotations

import asyncio

from musclebuilder.adapters.outbound.db.models import Base
from musclebuilder.adapters.outbound.db.session import engine


async def ensure_schema() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


def main() -> None:
    asyncio.run(ensure_schema())
    print("Database schema ready.")


if __name__ == "__main__":
    main()
