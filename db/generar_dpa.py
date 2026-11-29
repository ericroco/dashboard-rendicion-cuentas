import csv
import sys
from pathlib import Path

import openpyxl

# Convierte el Clasificador Geográfico Estadístico del INEC (hoja CODIGOS) en
# db/dpa_2026.csv (lo usan los mapas) y db/dpa_2026.sql (carga ref.dpa).
# uso: python -m db.generar_dpa "<ruta a CODIFICACIÓN_2026_v2.xlsx>"

COLUMNAS = ["DPA_PROVIN", "DPA_DESPRO", "DPA_CANTON", "DPA_DESCAN", "DPA_PARROQ", "DPA_DESPAR"]
MINUSCULAS = {"de", "del", "la", "las", "los", "el", "y", "en"}
DESTINO = Path(__file__).parent
VERSION = "2026"
NIVELES = ("PROVINCIA", "CANTON", "PARROQUIA")


##### nombres en mayúsculas → nombre propio

def palabra(p: str, primera: bool) -> str:
    if not primera and p in MINUSCULAS:
        return p
    if p.startswith("(") and len(p) > 1:
        return "(" + p[1].upper() + p[2:]
    return p[:1].upper() + p[1:]


def nombre_propio(texto: str) -> str:
    palabras = " ".join(str(texto).split()).lower().split(" ")
    return " ".join(palabra(p, i == 0) for i, p in enumerate(palabras))


##### lectura y validación

def leer_filas(ruta: str) -> list:
    libro = openpyxl.load_workbook(ruta, read_only=True, data_only=True)
    if "CODIGOS" not in libro.sheetnames:
        sys.exit("El archivo no tiene la hoja CODIGOS")
    filas = [f for f in libro["CODIGOS"].iter_rows(values_only=True) if any(f)]
    encabezado = [str(c).strip() if c else "" for c in filas[0]]
    # la tabla puede empezar en cualquier columna (en el archivo 2026 empieza en la B)
    inicio = encabezado.index(COLUMNAS[0]) if COLUMNAS[0] in encabezado else -1
    if inicio < 0 or encabezado[inicio : inicio + len(COLUMNAS)] != COLUMNAS:
        sys.exit(f"Columnas inesperadas: {encabezado}")
    fin = inicio + len(COLUMNAS)
    datos = [dict(zip(COLUMNAS, (str(c).strip() for c in f[inicio:fin]))) for f in filas[1:]]
    # al pie de la hoja vienen notas del INEC, no códigos
    codigos = [d for d in datos if d["DPA_PROVIN"].isdigit()]
    for nota in (d for d in datos if not d["DPA_PROVIN"].isdigit()):
        print(f"Fila ignorada (no es un código): {nota['DPA_PROVIN'][:90]}…")
    return codigos


def validar(f: dict) -> None:
    prov, cant, parr = f["DPA_PROVIN"], f["DPA_CANTON"], f["DPA_PARROQ"]
    ok = (
        len(prov) == 2 and len(cant) == 4 and len(parr) == 6
        and cant.startswith(prov) and parr.startswith(cant)
        and (prov + cant + parr).isdigit()
    )
    if not ok:
        sys.exit(f"Códigos inconsistentes: {f}")


def armar_catalogo(filas: list) -> list:
    catalogo = {}
    for f in filas:
        validar(f)
        prov, cant, parr = f["DPA_PROVIN"], f["DPA_CANTON"], f["DPA_PARROQ"]
        catalogo.setdefault(prov, ("PROVINCIA", nombre_propio(f["DPA_DESPRO"]), None))
        catalogo.setdefault(cant, ("CANTON", nombre_propio(f["DPA_DESCAN"]), prov))
        catalogo.setdefault(parr, ("PARROQUIA", nombre_propio(f["DPA_DESPAR"]), cant))
    # padres antes que hijos: la tabla tiene llave a sí misma
    return sorted(([c, *v] for c, v in catalogo.items()), key=lambda r: (len(r[0]), r[0]))


##### salidas

def escribir_csv(catalogo: list) -> Path:
    ruta = DESTINO / f"dpa_{VERSION}.csv"
    with ruta.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["codigo", "nivel", "nombre", "codigo_padre"])
        w.writerows([c, n, nom, padre or ""] for c, n, nom, padre in catalogo)
    return ruta


def literal(valor) -> str:
    return "null" if valor is None else "'" + str(valor).replace("'", "''") + "'"


def escribir_sql(catalogo: list) -> Path:
    ruta = DESTINO / f"dpa_{VERSION}.sql"
    valores = ",\n".join(
        f"    ({literal(c)}, {literal(n)}, {literal(nom)}, {literal(padre)}, '{VERSION}')"
        for c, n, nom, padre in catalogo
    )
    ruta.write_text(
        "-- División Político Administrativa del INEC, Clasificador Geográfico Estadístico "
        f"{VERSION}.\n-- Generado con db/generar_dpa.py; no editar a mano.\n\nbegin;\n\n"
        "insert into ref.dpa (codigo, nivel, nombre, codigo_padre, version) values\n"
        f"{valores}\non conflict (codigo) do update set nivel = excluded.nivel, "
        "nombre = excluded.nombre,\n    codigo_padre = excluded.codigo_padre, "
        "version = excluded.version;\n\ncommit;\n",
        encoding="utf-8",
    )
    return ruta


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit('uso: python -m db.generar_dpa "<ruta al xlsx del INEC>"')
    catalogo = armar_catalogo(leer_filas(sys.argv[1]))
    niveles = {n: sum(1 for r in catalogo if r[1] == n) for n in NIVELES}
    print(f"Listo: {escribir_csv(catalogo)} y {escribir_sql(catalogo)} | {niveles}")
