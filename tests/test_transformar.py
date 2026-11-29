from etl.transformar import (
    MapaEstado,
    MapaTipoSujeto,
    asignar_tipo_sujeto,
    derivar_estado_cumplimiento,
    hash_identificador,
)

# los valores "X1", "V1" son marcadores de prueba, no valores reales del CPCCS


def mapa_estado(confirmado, estado="X1", resultado="CUMPLIDO"):
    return MapaEstado(
        regla_id=1,
        origen_tabla="tbl_informe",
        estado_origen=estado,
        verificador_origen=None,
        tiene_informe=True,
        estado_cumplimiento=resultado,
        confirmado=confirmado,
    )


def test_estado_sin_mapeos_queda_nulo():
    assert derivar_estado_cumplimiento("tbl_informe", "X1", None, True, []) == (None, None)


def test_estado_con_mapeo_no_confirmado_queda_nulo():
    mapas = [mapa_estado(confirmado=False)]
    assert derivar_estado_cumplimiento("tbl_informe", "X1", None, True, mapas) == (None, None)


def test_estado_con_mapeo_confirmado_se_deriva():
    mapas = [mapa_estado(confirmado=True, resultado="INCUMPLIDO")]
    assert derivar_estado_cumplimiento("tbl_informe", "X1", None, True, mapas) == ("INCUMPLIDO", 1)


def test_estado_no_coincidente_queda_nulo():
    mapas = [mapa_estado(confirmado=True, estado="X2")]
    assert derivar_estado_cumplimiento("tbl_informe", "X1", None, True, mapas) == (None, None)


def test_tipo_sujeto_sin_mapeos_es_sin_clasificar():
    assert asignar_tipo_sujeto(7, "x", "y", []) == "SIN_CLASIFICAR"


def test_tipo_sujeto_hipotesis_no_confirmada_es_sin_clasificar():
    mapas = [MapaTipoSujeto(7, None, None, "EDUCACION_SUPERIOR", 100, False)]
    assert asignar_tipo_sujeto(7, "x", "y", mapas) == "SIN_CLASIFICAR"


def test_tipo_sujeto_confirmado_se_asigna_por_prioridad():
    mapas = [
        MapaTipoSujeto(7, None, None, "FUNCION_ESTADO", 200, True),
        MapaTipoSujeto(7, None, None, "EDUCACION_SUPERIOR", 100, True),
    ]
    assert asignar_tipo_sujeto(7, "x", "y", mapas) == "EDUCACION_SUPERIOR"


def test_hash_identificador_es_estable_y_depende_de_la_sal():
    a = hash_identificador("123", "sal1")
    assert a == hash_identificador("123", "sal1")
    assert a != hash_identificador("123", "sal2")
    assert len(a) == 64 and "123" not in a
