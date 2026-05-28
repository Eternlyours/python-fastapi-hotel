from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from crud.persons import get_person_by_id
from crud.photos import (
    get_person_photo,
    get_room_photo,
    list_person_photos,
    list_room_photos,
    unset_main_person_photos,
    unset_main_room_photos,
)
from crud.rooms import get_room_by_id
from models import Photo
from service.errors import AppServiceError
from settings.config import PERSON_PHOTOS_DIR, ROOM_PHOTOS_DIR, UPLOAD_DIR


ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_PHOTO_SIZE_BYTES = 10 * 1024 * 1024


def build_photo_url(file_path: str) -> str:
    normalized = file_path.replace("\\", "/").lstrip("/")
    return f"/uploads/{normalized}"


def _resolve_extension(upload: UploadFile) -> str:
    content_type = upload.content_type or ""
    ext = ALLOWED_IMAGE_TYPES.get(content_type)
    if ext is not None:
        return ext

    original_name = upload.filename or ""
    suffix = Path(original_name).suffix.lower()
    if suffix in {".jpg", ".jpeg"}:
        return ".jpg"
    if suffix in {".png", ".webp"}:
        return suffix

    raise AppServiceError(
        "Разрешены только файлы JPG, PNG или WEBP",
        status_code=422,
    )


async def _read_and_validate_file(upload: UploadFile) -> tuple[bytes, str]:
    file_bytes = await upload.read()
    if not file_bytes:
        raise AppServiceError("Файл пустой", status_code=422)

    if len(file_bytes) > MAX_PHOTO_SIZE_BYTES:
        raise AppServiceError(
            "Слишком большой файл (максимум 10 МБ)",
            status_code=422,
        )

    ext = _resolve_extension(upload)
    return file_bytes, ext


def _delete_file_safely(relative_path: str) -> None:
    file_to_delete = UPLOAD_DIR / relative_path
    try:
        file_to_delete.unlink(missing_ok=True)
    except OSError:
        pass


async def upload_person_photo(
    session: AsyncSession,
    *,
    person_id: int,
    upload: UploadFile,
    is_main: bool = False,
    description: str | None = None,
) -> Photo:
    person = await get_person_by_id(session, person_id)
    if person is None:
        raise AppServiceError("Person не найден", status_code=404)

    file_bytes, ext = await _read_and_validate_file(upload)

    person_dir = PERSON_PHOTOS_DIR / str(person_id)
    person_dir.mkdir(parents=True, exist_ok=True)

    stored_file_name = f"{uuid4().hex}{ext}"
    stored_path = person_dir / stored_file_name
    stored_path.write_bytes(file_bytes)

    relative_path = f"persons/{person_id}/{stored_file_name}"
    photo = Photo(
        person_id=person_id,
        room_id=None,
        file_name=stored_file_name,
        file_path=relative_path,
        is_main=is_main,
        description=description,
    )
    session.add(photo)

    if is_main:
        await unset_main_person_photos(session, person_id)

    await session.commit()
    await session.refresh(photo)

    if photo.is_main:
        await unset_main_person_photos(session, person_id, exclude_photo_id=photo.id)
        await session.commit()
        await session.refresh(photo)

    return photo


async def get_person_photos(
    session: AsyncSession,
    person_id: int,
) -> list[Photo]:
    person = await get_person_by_id(session, person_id)
    if person is None:
        raise AppServiceError("Person не найден", status_code=404)
    return await list_person_photos(session, person_id)


async def update_person_photo(
    session: AsyncSession,
    *,
    person_id: int,
    photo_id: int,
    is_main: bool | None = None,
    description: str | None = None,
) -> Photo:
    photo = await get_person_photo(session, person_id, photo_id)
    if photo is None:
        raise AppServiceError("Фото не найдено", status_code=404)

    if is_main is not None:
        if is_main:
            await unset_main_person_photos(session, person_id, exclude_photo_id=photo.id)
        photo.is_main = is_main

    if description is not None:
        photo.description = description

    await session.commit()
    await session.refresh(photo)
    return photo


async def delete_person_photo(
    session: AsyncSession,
    *,
    person_id: int,
    photo_id: int,
) -> None:
    photo = await get_person_photo(session, person_id, photo_id)
    if photo is None:
        raise AppServiceError("Фото не найдено", status_code=404)

    relative_path = photo.file_path
    await session.delete(photo)
    await session.commit()
    _delete_file_safely(relative_path)


async def upload_room_photo(
    session: AsyncSession,
    *,
    room_id: int,
    upload: UploadFile,
    is_main: bool = False,
    description: str | None = None,
) -> Photo:
    room = await get_room_by_id(session, room_id)
    if room is None:
        raise AppServiceError("Room не найден", status_code=404)

    file_bytes, ext = await _read_and_validate_file(upload)

    room_dir = ROOM_PHOTOS_DIR / str(room_id)
    room_dir.mkdir(parents=True, exist_ok=True)

    stored_file_name = f"{uuid4().hex}{ext}"
    stored_path = room_dir / stored_file_name
    stored_path.write_bytes(file_bytes)

    relative_path = f"rooms/{room_id}/{stored_file_name}"
    photo = Photo(
        person_id=None,
        room_id=room_id,
        file_name=stored_file_name,
        file_path=relative_path,
        is_main=is_main,
        description=description,
    )
    session.add(photo)

    if is_main:
        await unset_main_room_photos(session, room_id)

    await session.commit()
    await session.refresh(photo)

    if photo.is_main:
        await unset_main_room_photos(session, room_id, exclude_photo_id=photo.id)
        await session.commit()
        await session.refresh(photo)

    return photo


async def get_room_photos(
    session: AsyncSession,
    room_id: int,
) -> list[Photo]:
    room = await get_room_by_id(session, room_id)
    if room is None:
        raise AppServiceError("Room не найден", status_code=404)
    return await list_room_photos(session, room_id)


async def update_room_photo(
    session: AsyncSession,
    *,
    room_id: int,
    photo_id: int,
    is_main: bool | None = None,
    description: str | None = None,
) -> Photo:
    photo = await get_room_photo(session, room_id, photo_id)
    if photo is None:
        raise AppServiceError("Фото не найдено", status_code=404)

    if is_main is not None:
        if is_main:
            await unset_main_room_photos(session, room_id, exclude_photo_id=photo.id)
        photo.is_main = is_main

    if description is not None:
        photo.description = description

    await session.commit()
    await session.refresh(photo)
    return photo


async def delete_room_photo(
    session: AsyncSession,
    *,
    room_id: int,
    photo_id: int,
) -> None:
    photo = await get_room_photo(session, room_id, photo_id)
    if photo is None:
        raise AppServiceError("Фото не найдено", status_code=404)

    relative_path = photo.file_path
    await session.delete(photo)
    await session.commit()
    _delete_file_safely(relative_path)



