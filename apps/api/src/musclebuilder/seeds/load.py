import json
from pathlib import Path

SEEDS_DIR = Path(__file__).parent


def load_json(name: str) -> list | dict:
    path = SEEDS_DIR / name
    if not path.exists():
        return []
    return json.loads(path.read_text())


async def seed_all():
    from sqlalchemy import select
    from musclebuilder.adapters.outbound.db.models import Base, EquipmentModel, ExerciseModel, ProgramTemplateModel
    from musclebuilder.adapters.outbound.db.session import engine, SessionLocal

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with SessionLocal() as session:
        for item in load_json("technogym.json"):
            r = await session.execute(select(EquipmentModel).where(EquipmentModel.id == item["id"]))
            if not r.scalar_one_or_none():
                session.add(EquipmentModel(**item))
        for item in load_json("exercises.json"):
            r = await session.execute(select(ExerciseModel).where(ExerciseModel.id == item["id"]))
            if not r.scalar_one_or_none():
                session.add(ExerciseModel(**item))
        for item in load_json("programs.json"):
            r = await session.execute(select(ProgramTemplateModel).where(ProgramTemplateModel.id == item["id"]))
            if not r.scalar_one_or_none():
                session.add(ProgramTemplateModel(**item))
        await session.commit()

if __name__ == "__main__":
    import asyncio
    asyncio.run(seed_all())
