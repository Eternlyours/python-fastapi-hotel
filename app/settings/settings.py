from dotenv import load_dotenv, find_dotenv
from pydantic import BaseModel, Field, PostgresDsn
from pydantic_settings import BaseSettings, SettingsConfigDict


load_dotenv(find_dotenv(".env"))


class RunConfig(BaseModel):
    host: str = "0.0.0.0"
    port: int = 8000
    reload: bool = True
    
    
class DatabaseConfig(BaseModel):
    url: PostgresDsn
    echo: bool = True
    echo_pool: bool = False
    pool_size: int = 50
    max_overflow: int = 10
    
    
    naming_convention: dict[str, str] = {
        "ix": "ix_%(column_0_label)s",
        "uq": "uq_%(table_name)s_%(column_0_N_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "pk": "pk_%(table_name)s",
    }
    
    
class ApiV1PrefixConfig(BaseModel):
    prefix: str = "/v1"
    users: str = "/users"
    
    
class ApiConfig(BaseModel):
    prefix: str = "/api"
    v1: ApiV1PrefixConfig = ApiV1PrefixConfig()


class AuthConfig(BaseModel):
    secret_key: str = Field(default="dev-secret-change-me")
    access_token_ttl_seconds: int = 60 * 60 * 24  # 24h
    refresh_token_ttl_seconds: int = 60 * 60 * 24 * 30  # 30d

    
class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env.template" , ".env"),
        case_sensitive=False,
        env_nested_delimiter="__",
        env_prefix="APP_CONFIG__",
    )
    
    run: RunConfig = RunConfig()
    api: ApiConfig = ApiConfig()
    db: DatabaseConfig
    auth: AuthConfig = AuthConfig()
    
    
settings = Settings()



