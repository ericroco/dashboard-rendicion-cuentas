import pytest
from fastapi.testclient import TestClient

from api import seguridad
from api.main import app

client = TestClient(app)


def cabecera():
    return {"Authorization": f"Bearer {seguridad.crear_token('prueba', 'lector')}"}


##### sin datos (Data Mart vacío simulado)

@pytest.mark.parametrize(
    "ruta", ["/sujetos", "/cumplimiento", "/cumplimiento/resumen", "/territorios"]
)
def test_sin_datos_devuelve_lista_vacia(ruta, sin_datos):
    resp = client.get(ruta, headers=cabecera())
    assert resp.status_code == 200
    assert resp.json() == []


##### contra la base local: reglas que valen con o sin datos

def test_sujetos_respetan_el_limite_y_las_columnas():
    resp = client.get("/sujetos?limite=5", headers=cabecera())
    assert resp.status_code == 200
    assert len(resp.json()) <= 5
    for fila in resp.json():
        assert set(fila) == {"id", "nombre", "clase_sujeto", "tipo_sujeto"}


def test_cumplimiento_aplica_los_filtros():
    resp = client.get("/cumplimiento?anio=2024&tipo_sujeto=GAD", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert fila["anio"] == 2024
        assert fila["tipo_sujeto"] == "GAD"
        assert fila["estado_cumplimiento"] in {"CUMPLIDO", "INCUMPLIDO", "SIN_DETERMINAR"}


def test_resumen_trae_porcentajes_validos():
    resp = client.get("/cumplimiento/resumen", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert fila["total"] == fila["cumplido"] + fila["incumplido"] + fila["sin_determinar"]
        assert fila["pct_cumplimiento"] is None or 0 <= fila["pct_cumplimiento"] <= 100


def test_territorios_no_incluye_el_marcador_vacio():
    resp = client.get("/territorios", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert fila["nivel"] in {"PROVINCIA", "CANTON"}
        assert fila["nombre"] != "Sin territorio asignado"


def test_tipo_sujeto_desconocido_da_422():
    resp = client.get("/cumplimiento?tipo_sujeto=INVENTADO", headers=cabecera())
    assert resp.status_code == 422


def test_anio_fuera_de_rango_da_422():
    resp = client.get("/cumplimiento?anio=1800", headers=cabecera())
    assert resp.status_code == 422


def test_limite_excesivo_da_422():
    resp = client.get("/sujetos?limite=100000", headers=cabecera())
    assert resp.status_code == 422


def test_resumen_calcula_porcentaje_solo_con_los_determinados():
    from api.consultas import armar_resumen

    filas = [
        {"anio": 2024, "tipo_sujeto": "GAD", "total": 10, "cumplido": 3, "incumplido": 1,
         "sin_determinar": 6},
        {"anio": 2024, "tipo_sujeto": "FUNCION_ESTADO", "total": 4, "cumplido": 0,
         "incumplido": 0, "sin_determinar": 4},
    ]
    res = armar_resumen(filas)
    assert res[0]["pct_cumplimiento"] == 75.0
    assert res[1]["pct_cumplimiento"] is None
