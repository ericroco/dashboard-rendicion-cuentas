from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    pghost: str = "localhost"
    pgport: int = 5432
    pguser: str = ""
    pgpassword: str = ""
    dm_db: str = "dm_rendicion"

    # firma de los tokens; si falta, no se emiten ni se aceptan tokens
    jwt_secret: str = ""
    jwt_minutos: int = 60


@lru_cache
def get_config() -> Config:
    return Config()


def url_datamart(config: Config) -> URL:
    return URL.create(
        "postgresql+psycopg",
        username=config.pguser,
        password=config.pgpassword,
        host=config.pghost,
        port=config.pgport,
        database=config.dm_db,
    )
