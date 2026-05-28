from fastapi import HTTPException

from service.errors import AppServiceError


def raise_service_error(exc: AppServiceError) -> None:
    raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
