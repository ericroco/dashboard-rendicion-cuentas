from enum import Enum
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text

from api.db import get_engine
from api.seguridad import usuario_actual

router = APIRouter(tags=["consulta"], dependencies=[Depends(usuario_actual)])

MAX_LIMITE = 500


class TipoSujeto(str, Enum):
    gad = "GAD"
    funcion_estado = "FUNCION_ESTADO"
    educacion_superior = "EDUCACION_SUPERIOR"
    sin_clasificar = "SIN_CLASIFICAR"


class NivelTerritorio(str, Enum):
    provincia = "PROVINCIA"
    canton = "CANTON"


def correr(consulta: str, params: dict) -> list:
    with get_engine().connect() as con:
        return [dict(f) for f in con.execute(text(consulta), params).mappings().all()]


##### cumplimiento fila a fila (también lo usan las descargas)

SQL_CUMPLIMIENTO = """
select p.anio,
       s.nombre_mostrar as sujeto,
       s.clase_sujeto,
       t.tipo_sujeto_cod as tipo_sujeto,
       f.tiene_informe,
       coalesce(f.estado_cumplimiento, 'SIN_DETERMINAR') as estado_cumplimiento
from dm.fact_cumplimiento f
join dm.dim_periodo p on p.periodo_key = f.periodo_key and p.publicado
join dm.dim_sujeto_obligado s on s.sujeto_key = f.sujeto_key
left join dm.dim_tipo_sujeto t on t.tipo_sujeto_key = f.tipo_sujeto_key
where (cast(:anio as int) is null or p.anio = :anio)
  and (cast(:tipo as text) is null or t.tipo_sujeto_cod = :tipo)
order by p.anio, s.nombre_mostrar
limit :limite offset :desde
"""


def cumplimiento_filas(anio, tipo, limite, desde=0) -> list:
    params = {"anio": anio, "tipo": tipo, "limite": limite, "desde": desde}
    return correr(SQL_CUMPLIMIENTO, params)


@router.get("/cumplimiento")
def cumplimiento(
    anio: Optional[int] = Query(None, ge=2000, le=2100),
    tipo_sujeto: Optional[TipoSujeto] = None,
    limite: int = Query(100, ge=1, le=MAX_LIMITE),
    desde: int = Query(0, ge=0),
):
    tipo = tipo_sujeto.value if tipo_sujeto else None
    return cumplimiento_filas(anio, tipo, limite, desde)


##### resumen por período y tipo (sale del agregado)

SQL_RESUMEN = """
select p.anio,
       coalesce(t.tipo_sujeto_cod, 'SIN_CLASIFICAR') as tipo_sujeto,
       sum(a.total_sujetos)::int as total,
       sum(a.total_cumplido)::int as cumplido,
       sum(a.total_incumplido)::int as incumplido,
       sum(a.total_sin_determinar)::int as sin_determinar
from dm.agg_cumplimiento_periodo a
join dm.dim_periodo p on p.periodo_key = a.periodo_key and p.publicado
left join dm.dim_tipo_sujeto t on t.tipo_sujeto_key = a.tipo_sujeto_key
where (cast(:anio as int) is null or p.anio = :anio)
group by 1, 2
order by 1, 2
"""


def armar_resumen(filas: list) -> list:
    # el porcentaje se calcula solo con los sujetos ya determinados
    salida = []
    for f in filas:
        determinados = f["cumplido"] + f["incumplido"]
        pct = round(100.0 * f["cumplido"] / determinados, 2) if determinados else None
        salida.append({**f, "pct_cumplimiento": pct})
    return salida


@router.get("/cumplimiento/resumen")
def resumen(anio: Optional[int] = Query(None, ge=2000, le=2100)):
    return armar_resumen(correr(SQL_RESUMEN, {"anio": anio}))


##### cumplimiento por provincia o cantón (para el mapa)
# codigo es el de cartografía (INEC); los sujetos sin territorio no entran

SQL_POR_TERRITORIO = """
select tr.codigo_cartografia as codigo,
       tr.nombre,
       coalesce(left(tr.codigo_origen, 4) = 'SIM-', false) as es_simulado,
       sum(a.total_sujetos)::int as total,
       sum(a.total_cumplido)::int as cumplido,
       sum(a.total_incumplido)::int as incumplido,
       sum(a.total_sin_determinar)::int as sin_determinar
from dm.agg_cumplimiento_periodo a
join dm.dim_periodo p on p.periodo_key = a.periodo_key and p.publicado
join dm.dim_territorio tr on tr.territorio_key =
     case when cast(:nivel as text) = 'CANTON' then a.canton_key else a.provincia_key end
left join dm.dim_tipo_sujeto t on t.tipo_sujeto_key = a.tipo_sujeto_key
where (cast(:anio as int) is null or p.anio = :anio)
  and (cast(:tipo as text) is null or t.tipo_sujeto_cod = :tipo)
group by tr.territorio_key, tr.codigo_cartografia, tr.nombre, tr.codigo_origen
order by tr.nombre
"""


@router.get("/cumplimiento/territorio")
def por_territorio(
    nivel: NivelTerritorio = NivelTerritorio.provincia,
    anio: Optional[int] = Query(None, ge=2000, le=2100),
    tipo_sujeto: Optional[TipoSujeto] = None,
):
    tipo = tipo_sujeto.value if tipo_sujeto else None
    params = {"nivel": nivel.value, "anio": anio, "tipo": tipo}
    return armar_resumen(correr(SQL_POR_TERRITORIO, params))


##### sujetos obligados

SQL_SUJETOS = """
select s.sujeto_key as id,
       s.nombre_mostrar as nombre,
       s.clase_sujeto,
       t.tipo_sujeto_cod as tipo_sujeto
from dm.dim_sujeto_obligado s
left join dm.dim_tipo_sujeto t on t.tipo_sujeto_key = s.tipo_sujeto_key
where (cast(:tipo as text) is null or t.tipo_sujeto_cod = :tipo)
  and (cast(:anio as int) is null or exists (
        select 1 from dm.fact_cumplimiento f
        join dm.dim_periodo p on p.periodo_key = f.periodo_key and p.publicado
        where f.sujeto_key = s.sujeto_key and p.anio = :anio))
order by s.nombre_mostrar
limit :limite offset :desde
"""


@router.get("/sujetos")
def sujetos(
    anio: Optional[int] = Query(None, ge=2000, le=2100),
    tipo_sujeto: Optional[TipoSujeto] = None,
    limite: int = Query(100, ge=1, le=MAX_LIMITE),
    desde: int = Query(0, ge=0),
):
    tipo = tipo_sujeto.value if tipo_sujeto else None
    return correr(SQL_SUJETOS, {"anio": anio, "tipo": tipo, "limite": limite, "desde": desde})


##### territorios (provincia y cantón)

SQL_TERRITORIOS = """
select territorio_key as id, nivel, nombre, provincia_nombre, canton_nombre,
       latitud, longitud, codigo_cartografia
from dm.dim_territorio
where nivel in ('PROVINCIA', 'CANTON')
  and (cast(:nivel as text) is null or nivel = :nivel)
order by nivel, nombre
"""


@router.get("/territorios")
def territorios(nivel: Optional[NivelTerritorio] = None):
    return correr(SQL_TERRITORIOS, {"nivel": nivel.value if nivel else None})
