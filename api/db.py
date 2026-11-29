from functools import lru_cache

from sqlalchemy import create_engine

from api.config import get_config, url_datamart


@lru_cache
def get_engine():
    return create_engine(url_datamart(get_config()), pool_pre_ping=True)
