from fastapi.testclient import TestClient
from sqlalchemy import text

from api.db import get_engine
from api.main import app

client = TestClient(app)


def test_health_responde_ok():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"estado": "ok"}


def test_periodos_solo_devuelve_los_publicados():
    # se compara con la tabla, así no depende de lo cargado en local
    consulta = text("select anio from dm.dim_periodo where publicado order by anio")
    with get_engine().connect() as con:
        publicados = list(con.execute(consulta).scalars())
    resp = client.get("/periodos")
    assert resp.status_code == 200
    assert [p["anio"] for p in resp.json()] == publicados
