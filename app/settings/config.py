from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

UPLOAD_DIR = BASE_DIR / "uploads"

PERSON_PHOTOS_DIR = UPLOAD_DIR / "persons"
ROOM_PHOTOS_DIR = UPLOAD_DIR / "rooms"



