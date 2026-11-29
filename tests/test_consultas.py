import pytest
from fastapi.testclient import TestClient

from api import seguridad
from api.main import app

client = TestClient(app)


def cabecera():
    return {"Authorization": f"Bearer {seguridad.crear_token('prueba', 'lector')}"}


##### sin datos (Data Mart vacío simulado)

@pytest.mark.parametrize(
    "ruta",
    [
        "/sujetos",
        "/cumplimiento",
        "/cumplimiento/resumen",
        "/cumplimiento/territorio",
        "/cumplimiento/subtipos",
        "/territorios",
        "/tipos",
    ],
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


COLUMNAS_CUMPLIMIENTO = {
    "anio", "sujeto", "clase_sujeto", "tipo_sujeto", "subtipo", "provincia", "canton",
    "parroquia", "tiene_informe", "estado_cumplimiento",
}


def test_cumplimiento_trae_el_territorio_y_el_subtipo():
    resp = client.get("/cumplimiento?limite=20", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert set(fila) == COLUMNAS_CUMPLIMIENTO


def test_cumplimiento_filtra_por_territorio_estado_y_nombre():
    url = "/cumplimiento?provincia=11&canton=1101&estado=INCUMPLIDO&q=simulad&limite=50"
    resp = client.get(url, headers=cabecera())
    assert resp.status_code == 200
    filas = resp.json()
    assert len({f["provincia"] for f in filas}) <= 1
    assert len({f["canton"] for f in filas}) <= 1
    for fila in filas:
        assert fila["estado_cumplimiento"] == "INCUMPLIDO"
        assert "simulad" in fila["sujeto"].lower()


def test_cumplimiento_filtra_por_subtipo():
    resp = client.get("/cumplimiento?subtipo=GAD_MUNICIPAL&limite=20", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert fila["subtipo"] == "GAD municipal"


@pytest.mark.parametrize(
    "consulta",
    [
        "provincia=1",
        "canton=11",
        "parroquia=1101",
        "estado=PENDIENTE",
        "q=x",
        "subtipo=gad municipal",
    ],
)
def test_filtros_invalidos_dan_422(consulta):
    resp = client.get(f"/cumplimiento?{consulta}", headers=cabecera())
    assert resp.status_code == 422


def test_tipos_traen_sus_subtipos():
    resp = client.get("/tipos", headers=cabecera())
    assert resp.status_code == 200
    for tipo in resp.json():
        assert set(tipo) == {"tipo_sujeto", "nombre", "subtipos"}
        for subtipo in tipo["subtipos"]:
            assert set(subtipo) == {"subtipo", "nombre", "clase_sujeto"}


def test_armar_tipos_agrupa_los_subtipos_bajo_su_tipo():
    from api.consultas import armar_tipos

    filas = [
        {"tipo_sujeto": "GAD", "nombre": "GAD", "subtipo": "ALCALDE",
         "subtipo_nombre": "Alcalde o alcaldesa", "clase_sujeto": "AUTORIDAD"},
        {"tipo_sujeto": "GAD", "nombre": "GAD", "subtipo": "GAD_MUNICIPAL",
         "subtipo_nombre": "GAD municipal", "clase_sujeto": "INSTITUCION"},
        {"tipo_sujeto": "SIN_CLASIFICAR", "nombre": "Sin clasificar", "subtipo": None,
         "subtipo_nombre": None, "clase_sujeto": None},
    ]
    assert armar_tipos(filas) == [
        {"tipo_sujeto": "GAD", "nombre": "GAD", "subtipos": [
            {"subtipo": "ALCALDE", "nombre": "Alcalde o alcaldesa", "clase_sujeto": "AUTORIDAD"},
            {"subtipo": "GAD_MUNICIPAL", "nombre": "GAD municipal", "clase_sujeto": "INSTITUCION"},
        ]},
        {"tipo_sujeto": "SIN_CLASIFICAR", "nombre": "Sin clasificar", "subtipos": []},
    ]


def test_subtipos_traen_totales_por_subtipo():
    resp = client.get("/cumplimiento/subtipos?anio=2024&tipo_sujeto=GAD", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert fila["tipo_sujeto"] == "GAD"
        assert fila["total"] == fila["cumplido"] + fila["incumplido"] + fila["sin_determinar"]
        assert {"anio", "subtipo", "nombre", "clase_sujeto", "pct_cumplimiento"} <= set(fila)


def test_resumen_de_una_provincia_no_supera_el_nacional():
    nacional = client.get("/cumplimiento/resumen?anio=2024", headers=cabecera()).json()
    loja = client.get("/cumplimiento/resumen?anio=2024&provincia=11", headers=cabecera()).json()
    assert sum(f["total"] for f in loja) <= sum(f["total"] for f in nacional)


def test_territorios_en_cascada():
    cantones = client.get("/territorios?nivel=CANTON&provincia=11", headers=cabecera()).json()
    for fila in cantones:
        assert fila["nivel"] == "CANTON"
        assert fila["provincia_codigo"] == "11"
    parroquias = client.get("/territorios?nivel=PARROQUIA&canton=1101", headers=cabecera()).json()
    for fila in parroquias:
        assert fila["canton_codigo"] == "1101"
        assert fila["codigo_cartografia"].startswith("1101")


def test_cumplimiento_por_parroquia_dentro_de_un_canton():
    url = "/cumplimiento/territorio?nivel=PARROQUIA&canton=1101&anio=2024"
    resp = client.get(url, headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert fila["codigo"] is None or fila["codigo"].startswith("1101")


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
        assert fila["nivel"] in {"PROVINCIA", "CANTON", "PARROQUIA"}
        assert fila["nombre"] != "Sin territorio asignado"


COLUMNAS_TERRITORIO = {
    "codigo", "nombre", "es_simulado", "total", "cumplido", "incumplido", "sin_determinar",
    "pct_cumplimiento",
}


def test_cumplimiento_por_provincia_trae_codigo_y_porcentaje():
    resp = client.get("/cumplimiento/territorio?nivel=PROVINCIA", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert set(fila) == COLUMNAS_TERRITORIO
        assert fila["codigo"] is None or len(fila["codigo"]) == 2
        assert fila["total"] == fila["cumplido"] + fila["incumplido"] + fila["sin_determinar"]
        assert fila["pct_cumplimiento"] is None or 0 <= fila["pct_cumplimiento"] <= 100


def test_cumplimiento_por_canton_usa_codigos_de_canton():
    resp = client.get("/cumplimiento/territorio?nivel=CANTON&anio=2024", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert fila["codigo"] is None or len(fila["codigo"]) == 4


def test_cumplimiento_por_territorio_no_supera_el_total_del_anio():
    # los sujetos sin territorio quedan fuera del mapa, nunca se cuentan dos veces
    params = "anio=2024&tipo_sujeto=GAD"
    provincias = client.get(f"/cumplimiento/territorio?{params}", headers=cabecera()).json()
    resumen = client.get("/cumplimiento/resumen?anio=2024", headers=cabecera()).json()
    total_gad = sum(f["total"] for f in resumen if f["tipo_sujeto"] == "GAD")
    assert sum(f["total"] for f in provincias) <= total_gad


def test_nivel_de_territorio_desconocido_da_422():
    resp = client.get("/cumplimiento/territorio?nivel=BARRIO", headers=cabecera())
    assert resp.status_code == 422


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
