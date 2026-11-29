import sys
from pathlib import Path

import psycopg

from api.config import get_config

# solo se usa contra el Postgres de desarrollo
HOSTS_LOCALES = {"localhost", "127.0.0.1", "::1"}


##### corre un archivo .sql contra el Data Mart local
# uso: python -m db.ejecutar_sql db/datos_simulados.sql

def ejecutar(ruta: str) -> None:
    config = get_config()
    if config.pghost not in HOSTS_LOCALES:
        sys.exit(f"Se niega a correr fuera de local (PGHOST={config.pghost})")
    sql = Path(ruta).read_text(encoding="utf-8")
    with psycopg.connect(
        host=config.pghost,
        port=config.pgport,
        user=config.pguser,
        password=config.pgpassword,
        dbname=config.dm_db,
        autocommit=True,
    ) as con:
        con.execute(sql)
    print(f"Listo: {ruta}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("uso: python -m db.ejecutar_sql <archivo.sql>")
    ejecutar(sys.argv[1])
