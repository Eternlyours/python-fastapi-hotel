from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from models import Photo


async def list_person_photos(
    session: AsyncSession,
    person_id: int,
) -> list[Photo]:
    stmt = (
        select(Photo)
        .where(Photo.person_id == person_id)
        .order_by(Photo.is_main.desc(), Photo.uploaded_at.desc())
    )
    return (await session.scalars(stmt)).all()


async def get_person_photo(
    session: AsyncSession,
    person_id: int,
    photo_id: int,
) -> Photo | None:
    stmt = select(Photo).where(Photo.id == photo_id, Photo.person_id == person_id)
    return await session.scalar(stmt)


async def unset_main_person_photos(
    session: AsyncSession,
    person_id: int,
    exclude_photo_id: int | None = None,
) -> None:
    stmt = update(Photo).where(Photo.person_id == person_id)
    if exclude_photo_id is not None:
        stmt = stmt.where(Photo.id != exclude_photo_id)
    stmt = stmt.values(is_main=False)
    await session.execute(stmt)


async def list_room_photos(
    session: AsyncSession,
    room_id: int,
) -> list[Photo]:
    stmt = (
        select(Photo)
        .where(Photo.room_id == room_id)
        .order_by(Photo.is_main.desc(), Photo.uploaded_at.desc())
    )
    return (await session.scalars(stmt)).all()


async def get_room_photo(
    session: AsyncSession,
    room_id: int,
    photo_id: int,
) -> Photo | None:
    stmt = select(Photo).where(Photo.id == photo_id, Photo.room_id == room_id)
    return await session.scalar(stmt)


async def unset_main_room_photos(
    session: AsyncSession,
    room_id: int,
    exclude_photo_id: int | None = None,
) -> None:
    stmt = update(Photo).where(Photo.room_id == room_id)
    if exclude_photo_id is not None:
        stmt = stmt.where(Photo.id != exclude_photo_id)
    stmt = stmt.values(is_main=False)
    await session.execute(stmt)



