import re

##### columnas prohibidas (credenciales y datos personales)

PATRON_PROHIBIDO = re.compile(
    r"password|^xxxx|nombre_abuela|mes_nacimiento|fecha_nacimiento"
    r"|documento_cedula|documento_certificado|^ruta_|_doc$",
    re.IGNORECASE,
)

##### lista blanca por tabla (esquema, tabla) -> columnas

COLUMNAS_PERMITIDAS: dict[tuple[str, str], tuple[str, ...]] = {
    ("esq_rendicioncuentas", "tbl_informe"): (
        "inf_cod", "inst_cod", "inf_periodo", "inf_desde", "inf_hasta",
        "inf_fechaini", "inf_fechafin", "inf_verificador", "inf_estado",
        "inf_gpr_educacion", "inf_contador_apertura",
    ),
    # sin ina_proceso_rc ni ina_aportes_ciu (texto libre, no se usa en Fase 1)
    ("esq_rendicioncuentas", "tbl_informe_autoridad"): (
        "inf_aut_cod", "identificador", "inf_aut_periodo", "inf_aut_desde",
        "inf_aut_hasta", "inf_aut_fechain", "inf_aut_fechafin",
        "inf_aut_verificador", "inf_aut_estado", "inf_aut_fecha_rendicion",
        "inf_aut_lugar", "inf_aut_numero_asistentes", "inf_aut_tributo",
        "inf_aut_medio_tributario", "inf_contador_apertura",
    ),
    # sin rutas a archivos ni contactos (inst_dir, inst_tel, inst_ema)
    ("esq_catalogos", "tbl_institucion"): (
        "inst_cod", "inst_ruc", "inst_nom", "prov_cod", "cant_cod", "parro_cod",
        "inst_pag", "inst_tf_cod", "inst_tme_cod", "inst_sec_cod", "inst_fun_cod",
        "inst_tip_des", "inst_des_udaf", "inst_fecha_creacion",
        "inst_fecha_registro", "inst_fecha_activar", "inst_verificador",
        "inst_estado", "inst_periodo", "ties_cod",
    ),
    ("esq_catalogos", "tbl_localizacion"): (
        "id_localizacion", "codigo", "nombre", "id_localizacion_padre",
        "categoria", "otros", "latitud", "longitud", "zona", "codigo_vue",
        "nombre_ingles", "geografico_mfin", "estado",
    ),
    ("esq_catalogos", "tbl_tipo_informe"): ("tf_cod", "tf_nom", "tf_des"),
    ("esq_catalogos", "tbl_funcion"): ("fun_cod", "fun_des", "fun_est"),
    ("esq_catalogos", "tbl_sector"): ("sec_cod", "sec_des", "sec_est"),
    ("esq_catalogos", "tbl_tipo_medio"): ("tme_cod", "tme_des", "tme_est"),
    ("esq_catalogos", "tbl_tipo_ies"): ("ties_cod", "ties_des", "ties_est"),
    # sin contactos; identificador se lee solo para guardarlo como hash
    ("esq_autoridades", "tbl_autoridad"): (
        "aut_codigo", "identificador", "nombre", "dignidad", "tipo_autoridad",
        "nivel_gobierno", "desagregacion_gobierno", "institucion_dignidad",
        "ambito", "periodo", "provincia", "canton", "parroquia",
        "provincia_cne", "canton_cne", "parroquia_cne",
        "periodogestion_desde", "periodogestion_hasta", "estado",
        "aut_verificador", "ruc",
    ),
}


def armar_select(esquema: str, tabla: str) -> str:
    clave = (esquema, tabla)
    if clave not in COLUMNAS_PERMITIDAS:
        raise ValueError(f"Tabla no autorizada para extraer: {esquema}.{tabla}")
    columnas = COLUMNAS_PERMITIDAS[clave]
    prohibidas = [c for c in columnas if PATRON_PROHIBIDO.search(c)]
    if prohibidas:
        raise ValueError(f"Columnas prohibidas en la lista blanca: {prohibidas}")
    return f"select {', '.join(columnas)} from {esquema}.{tabla}"
