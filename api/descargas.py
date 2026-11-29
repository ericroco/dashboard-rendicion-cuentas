import csv
import io
import json
from enum import Enum
from typing import Optional

from fastapi import APIRouter, Depends, Response
from openpyxl import Workbook

from api.consultas import BusquedaDep, EstadoCumplimiento, FiltrosDep, cumplimiento_filas
from api.seguridad import usuario_actual

router = APIRouter(prefix="/descargas", tags=["descargas"], dependencies=[Depends(usuario_actual)])

# solo columnas ya publicables; nada de datos personales
COLUMNAS = [
    "anio", "sujeto", "clase_sujeto", "tipo_sujeto", "subtipo", "provincia", "canton",
    "parroquia", "tiene_informe", "estado_cumplimiento",
]
MAX_FILAS_DESCARGA = 100_000
INICIO_FORMULA = ("=", "+", "-", "@", "\t", "\r")


class Formato(str, Enum):
    csv = "csv"
    json = "json"
    xlsx = "xlsx"


##### formatos

def neutralizar(valor):
    # evita que Excel ejecute un texto que empieza como fórmula
    if isinstance(valor, str) and valor.startswith(INICIO_FORMULA):
        return "'" + valor
    return valor


def limpiar(filas: list) -> list:
    return [[neutralizar(f.get(c)) for c in COLUMNAS] for f in filas]


def a_csv(filas: list) -> bytes:
    salida = io.StringIO()
    escritor = csv.writer(salida)
    escritor.writerow(COLUMNAS)
    escritor.writerows(limpiar(filas))
    # utf-8 con BOM para que Excel respete las tildes
    return salida.getvalue().encode("utf-8-sig")


def a_xlsx(filas: list) -> bytes:
    libro = Workbook()
    hoja = libro.active
    hoja.title = "cumplimiento"
    hoja.append(COLUMNAS)
    for fila in limpiar(filas):
        hoja.append(fila)
        # fuerza texto para que nunca se lea como fórmula
        for celda in hoja[hoja.max_row]:
            if isinstance(celda.value, str):
                celda.data_type = "s"
    salida = io.BytesIO()
    libro.save(salida)
    return salida.getvalue()


def a_json(filas: list) -> bytes:
    limpias = [{c: f.get(c) for c in COLUMNAS} for f in filas]
    return json.dumps(limpias, ensure_ascii=False).encode("utf-8")


FORMATOS = {
    Formato.csv: (a_csv, "text/csv; charset=utf-8"),
    Formato.json: (a_json, "application/json"),
    Formato.xlsx: (
        a_xlsx,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ),
}


##### ruta

@router.get("/cumplimiento")
def descargar_cumplimiento(
    formato: Formato,
    f: FiltrosDep,
    q: BusquedaDep,
    estado: Optional[EstadoCumplimiento] = None,
):
    filas = cumplimiento_filas(f, estado.value if estado else None, q, MAX_FILAS_DESCARGA)
    convertir, media = FORMATOS[formato]
    nombre = f"cumplimiento.{formato.value}"
    return Response(
        content=convertir(filas),
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="{nombre}"'},
    )
