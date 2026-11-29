import pytest

from etl.columnas import COLUMNAS_PERMITIDAS, PATRON_PROHIBIDO, armar_select

PROHIBIDAS_CONOCIDAS = [
    "password", "xxxx", "xxxxxx", "nombre_abuela", "mes_nacimiento",
    "fecha_nacimiento", "documento_cedula", "documento_certificado",
    "ruta_archivo_validador", "inst_ruc_doc", "inst_proceso_doc", "inst_carga_doc",
]


@pytest.mark.parametrize("columna", PROHIBIDAS_CONOCIDAS)
def test_patron_detecta_columnas_prohibidas(columna):
    assert PATRON_PROHIBIDO.search(columna)


@pytest.mark.parametrize("clave", list(COLUMNAS_PERMITIDAS))
def test_lista_blanca_no_tiene_columnas_prohibidas(clave):
    esquema, tabla = clave
    sql = armar_select(esquema, tabla)
    for columna in COLUMNAS_PERMITIDAS[clave]:
        assert not PATRON_PROHIBIDO.search(columna)
    assert sql.startswith("select ") and sql.endswith(f"from {esquema}.{tabla}")


def test_tabla_de_usuarios_no_se_extrae():
    with pytest.raises(ValueError):
        armar_select("esq_usuarios", "tbl_usuario")


def test_textos_libres_de_autoridad_no_se_extraen():
    sql = armar_select("esq_rendicioncuentas", "tbl_informe_autoridad")
    assert "ina_proceso_rc" not in sql
    assert "ina_aportes_ciu" not in sql
