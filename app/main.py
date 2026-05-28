from contextlib import asynccontextmanager

import uvicorn
from fastapi import Depends, FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from auth.middleware import AuthTokenMiddleware
from dependencies import swagger_bearer_auth
from routers.additional_services import router as additional_services_router
from routers.setup import router as setup_router
from routers.auth import router as auth_router
from routers.cities import router as cities_router
from routers.cleaning_schedules import router as cleaning_schedules_router
from routers.clients import router as clients_router
from routers.employees import router as employees_router
from routers.floors import router as floors_router
from routers.hotel import router as hotel_router
from routers.persons import router as persons_router
from routers.room_types import router as room_types_router
from routers.rooms import router as rooms_router
from routers.room_services import router as room_services_router
from routers.users import router as users_router
from settings import db_settings, settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with db_settings.engine.begin():
        pass
    yield
    print("Остановка приложения...")
    await db_settings.dispose()
    
    
main_app = FastAPI(
    # default_response_class=ORJSONResponse,
    lifespan=lifespan,
    title="Hostel API"
)
main_app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
main_app.add_middleware(AuthTokenMiddleware)

main_app.mount(
    "/uploads",
    StaticFiles(directory="uploads"),
    name="uploads"
)

API_V1_PREFIX = f"{settings.api.prefix}{settings.api.v1.prefix}"
main_app.include_router(setup_router, prefix=API_V1_PREFIX)
main_app.include_router(auth_router, prefix=API_V1_PREFIX)
main_app.include_router(users_router, prefix=API_V1_PREFIX)
main_app.include_router(persons_router, prefix=API_V1_PREFIX)
main_app.include_router(rooms_router, prefix=API_V1_PREFIX)
main_app.include_router(room_services_router, prefix=API_V1_PREFIX)
main_app.include_router(hotel_router, prefix=API_V1_PREFIX)
main_app.include_router(
    cities_router,
    prefix=API_V1_PREFIX,
    tags=["master-data"],
    dependencies=[Depends(swagger_bearer_auth)],
)
main_app.include_router(
    floors_router,
    prefix=API_V1_PREFIX,
    tags=["master-data"],
    dependencies=[Depends(swagger_bearer_auth)],
)
main_app.include_router(
    room_types_router,
    prefix=API_V1_PREFIX,
    tags=["master-data"],
    dependencies=[Depends(swagger_bearer_auth)],
)
main_app.include_router(
    additional_services_router,
    prefix=API_V1_PREFIX,
    tags=["master-data"],
    dependencies=[Depends(swagger_bearer_auth)],
)
main_app.include_router(
    clients_router,
    prefix=API_V1_PREFIX,
    tags=["master-data"],
    dependencies=[Depends(swagger_bearer_auth)],
)
main_app.include_router(
    employees_router,
    prefix=API_V1_PREFIX,
    tags=["master-data"],
    dependencies=[Depends(swagger_bearer_auth)],
)
main_app.include_router(
    cleaning_schedules_router,
    prefix=API_V1_PREFIX,
    tags=["master-data"],
    dependencies=[Depends(swagger_bearer_auth)],
)

@main_app.get("/")
async def read_root():
    return {"Hello": "World"}       



if __name__ == "__main__":
    uvicorn.run(
        "main:main_app",
        host=settings.run.host,
        port=settings.run.port,
        reload=settings.run.reload,
    )




