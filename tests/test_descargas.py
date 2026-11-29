import csv
import io

from fastapi.testclient import TestClient
from openpyxl import load_workbook

from api import descargas, seguridad
from api.main import app

client = TestClient(app)

FILAS = [
    {"anio": 2024, "sujeto": "Municipio A", "tipo_sujeto": "GAD",
     "estado_cumplimiento": "SIN_DETERMINAR"},
    {"anio": 2024, "sujeto": "=CMD()", "tipo_sujeto": "GAD",
     "estado_cumplimiento": "CUMPLIDO"},
]


def cabecera():
    return {"Authorization": f"Bearer {seguridad.crear_token('prueba', 'lector')}"}


def test_descarga_sin_token_da_401():
    assert client.get("/descargas/cumplimiento?formato=csv").status_code == 401


def test_formato_desconocido_da_422():
    resp = client.get("/descargas/cumplimiento?formato=pdf", headers=cabecera())
    assert resp.status_code == 422


def test_csv_vacio_trae_solo_encabezados(sin_datos):
    resp = client.get("/descargas/cumplimiento?formato=csv", headers=cabecera())
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/csv")
    assert "attachment" in resp.headers["content-disposition"]
    texto = resp.content.decode("utf-8-sig")
    assert texto.strip().split(",") == descargas.COLUMNAS


def test_json_vacio_es_lista(sin_datos):
    resp = client.get("/descargas/cumplimiento?formato=json", headers=cabecera())
    assert resp.status_code == 200
    assert resp.json() == []


def test_xlsx_vacio_se_puede_abrir(sin_datos):
    resp = client.get("/descargas/cumplimiento?formato=xlsx", headers=cabecera())
    assert resp.status_code == 200
    hoja = load_workbook(io.BytesIO(resp.content)).active
    assert hoja.cell(1, 1).value == "anio"
    assert hoja.max_row == 1


def test_json_solo_trae_columnas_publicables():
    # contra la base local: vale con o sin datos cargados
    resp = client.get("/descargas/cumplimiento?formato=json&anio=2025", headers=cabecera())
    assert resp.status_code == 200
    for fila in resp.json():
        assert list(fila) == descargas.COLUMNAS


def test_csv_neutraliza_formulas():
    contenido = descargas.a_csv(FILAS).decode("utf-8-sig")
    filas = list(csv.DictReader(io.StringIO(contenido)))
    assert filas[0]["sujeto"] == "Municipio A"
    assert filas[1]["sujeto"] == "'=CMD()"


def test_xlsx_neutraliza_formulas():
    hoja = load_workbook(io.BytesIO(descargas.a_xlsx(FILAS))).active
    assert hoja.cell(3, 2).value == "'=CMD()"
    assert hoja.cell(3, 2).data_type == "s"


def test_columnas_de_descarga_no_incluyen_datos_personales():
    prohibidas = {"identificador_hash", "password", "cedula", "email", "telefono"}
    assert not prohibidas & set(descargas.COLUMNAS)
