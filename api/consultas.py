from dataclasses import asdict, dataclass
from enum import Enum
from typing import Annotated, Optional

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
    parroquia = "PARROQUIA"


class EstadoCumplimiento(str, Enum):
    cumplido = "CUMPLIDO"
    incumplido = "INCUMPLIDO"
    sin_determinar = "SIN_DETERMINAR"


def correr(consulta: str, params: dict) -> list:
    with get_engine().connect() as con:
        return [dict(f) for f in con.execute(text(consulta), params).mappings().all()]


##### filtros comunes a todas las consultas
# los territorios se filtran por su código del INEC (el mismo de los mapas)

@dataclass(frozen=True)
class Filtros:
    anio: Optional[int] = None
    tipo: Optional[str] = None
    subtipo: Optional[str] = None
    provincia: Optional[str] = None
    canton: Optional[str] = None
    parroquia: Optional[str] = None


def filtros(
    anio: Optional[int] = Query(None, ge=2000, le=2100),
    tipo_sujeto: Optional[TipoSujeto] = None,
    subtipo: Optional[str] = Query(None, pattern=r"^[A-Z_]{2,30}$"),
    provincia: Optional[str] = Query(None, pattern=r"^\d{2}$"),
    canton: Optional[str] = Query(None, pattern=r"^\d{4}$"),
    parroquia: Optional[str] = Query(None, pattern=r"^\d{6}$"),
) -> Filtros:
    tipo = tipo_sujeto.value if tipo_sujeto else None
    return Filtros(anio, tipo, subtipo, provincia, canton, parroquia)


FiltrosDep = Annotated[Filtros, Depends(filtros)]


# condiciones sobre los hechos (fila a fila)
WHERE_HECHOS = """
    (cast(:anio as int) is null or p.anio = :anio)
    and (cast(:tipo as text) is null or ts.tipo_sujeto_cod = :tipo)
    and (cast(:subtipo as text) is null or s.subtipo_cod = :subtipo)
    and (cast(:provincia as text) is null or tp.codigo_cartografia = :provincia)
    and (cast(:canton as text) is null or tc.codigo_cartografia = :canton)
    and (cast(:parroquia as text) is null
         or (tr.nivel = 'PARROQUIA' and tr.codigo_cartografia = :parroquia))
"""

# las mismas condiciones sobre el agregado
JOINS_AGREGADO = """
from dm.agg_cumplimiento_periodo a
join dm.dim_periodo p on p.periodo_key = a.periodo_key and p.publicado
left join dm.dim_tipo_sujeto ts on ts.tipo_sujeto_key = a.tipo_sujeto_key
left join dm.dim_territorio tp on tp.territorio_key = a.provincia_key
left join dm.dim_territorio tc on tc.territorio_key = a.canton_key
left join dm.dim_territorio tq on tq.territorio_key = a.parroquia_key
"""

WHERE_AGREGADO = """
    (cast(:anio as int) is null or p.anio = :anio)
    and (cast(:tipo as text) is null or ts.tipo_sujeto_cod = :tipo)
    and (cast(:subtipo as text) is null or a.subtipo_cod = :subtipo)
    and (cast(:provincia as text) is null or tp.codigo_cartografia = :provincia)
    and (cast(:canton as text) is null or tc.codigo_cartografia = :canton)
    and (cast(:parroquia as text) is null or tq.codigo_cartografia = :parroquia)
"""

TOTALES = """
       sum(a.total_sujetos)::int as total,
       sum(a.total_cumplido)::int as cumplido,
       sum(a.total_incumplido)::int as incumplido,
       sum(a.total_sin_determinar)::int as sin_determinar
"""


def armar_resumen(filas: list) -> list:
    # el porcentaje se calcula solo con los sujetos ya determinados
    salida = []
    for f in filas:
        determinados = f["cumplido"] + f["incumplido"]
        pct = round(100.0 * f["cumplido"] / determinados, 2) if determinados else None
        salida.append({**f, "pct_cumplimiento": pct})
    return salida


##### cumplimiento fila a fila (también lo usan las descargas)

SQL_CUMPLIMIENTO = f"""
select p.anio,
       s.nombre_mostrar as sujeto,
       s.clase_sujeto,
       ts.tipo_sujeto_cod as tipo_sujeto,
       ss.nombre as subtipo,
       tp.nombre as provincia,
       tc.nombre as canton,
       case when tr.nivel = 'PARROQUIA' then tr.nombre end as parroquia,
       f.tiene_informe,
       coalesce(f.estado_cumplimiento, 'SIN_DETERMINAR') as estado_cumplimiento
from dm.fact_cumplimiento f
join dm.dim_periodo p on p.periodo_key = f.periodo_key and p.publicado
join dm.dim_sujeto_obligado s on s.sujeto_key = f.sujeto_key
left join dm.dim_tipo_sujeto ts on ts.tipo_sujeto_key = f.tipo_sujeto_key
left join ref.subtipo_sujeto ss on ss.subtipo_cod = s.subtipo_cod
left join dm.dim_territorio tr on tr.territorio_key = f.territorio_key
left join dm.dim_territorio tp on tp.territorio_key = tr.provincia_key
left join dm.dim_territorio tc on tc.territorio_key = tr.canton_key
where {WHERE_HECHOS}
  and (cast(:estado as text) is null
       or coalesce(f.estado_cumplimiento, 'SIN_DETERMINAR') = :estado)
  and (cast(:q as text) is null or strpos(lower(s.nombre_mostrar), lower(:q)) > 0)
order by p.anio desc, s.nombre_mostrar
limit :limite offset :desde
"""


def cumplimiento_filas(
    f: Filtros, estado: Optional[str], q: Optional[str], limite: int, desde: int = 0
) -> list:
    params = {**asdict(f), "estado": estado, "q": q, "limite": limite, "desde": desde}
    return correr(SQL_CUMPLIMIENTO, params)


def texto_busqueda(
    q: Optional[str] = Query(None, min_length=2, max_length=100),
) -> Optional[str]:
    return q.strip() if q else None


BusquedaDep = Annotated[Optional[str], Depends(texto_busqueda)]


@router.get("/cumplimiento")
def cumplimiento(
    f: FiltrosDep,
    q: BusquedaDep,
    estado: Optional[EstadoCumplimiento] = None,
    limite: int = Query(100, ge=1, le=MAX_LIMITE),
    desde: int = Query(0, ge=0),
):
    return cumplimiento_filas(f, estado.value if estado else None, q, limite, desde)


##### resumen por período y tipo (sale del agregado)

SQL_RESUMEN = f"""
select p.anio,
       coalesce(ts.tipo_sujeto_cod, 'SIN_CLASIFICAR') as tipo_sujeto,
       {TOTALES}
{JOINS_AGREGADO}
where {WHERE_AGREGADO}
group by 1, 2
order by 1, 2
"""


@router.get("/cumplimiento/resumen")
def resumen(f: FiltrosDep):
    return armar_resumen(correr(SQL_RESUMEN, asdict(f)))


##### resumen por subtipo: no se compara un municipio con una universidad

SQL_SUBTIPOS = f"""
select p.anio,
       ss.tipo_sujeto_cod as tipo_sujeto,
       ss.subtipo_cod as subtipo,
       ss.nombre,
       ss.clase_sujeto,
       {TOTALES}
{JOINS_AGREGADO}
join ref.subtipo_sujeto ss on ss.subtipo_cod = a.subtipo_cod
where {WHERE_AGREGADO}
group by p.anio, ss.tipo_sujeto_cod, ss.subtipo_cod, ss.nombre, ss.clase_sujeto, ss.orden
order by p.anio, ss.orden
"""


@router.get("/cumplimiento/subtipos")
def por_subtipo(f: FiltrosDep):
    return armar_resumen(correr(SQL_SUBTIPOS, asdict(f)))


##### cumplimiento por provincia, cantón o parroquia (para el mapa)
# codigo es el de cartografía (INEC); los sujetos sin territorio no entran

SQL_POR_TERRITORIO = f"""
select tr.codigo_cartografia as codigo,
       tr.nombre,
       coalesce(left(tr.codigo_origen, 4) = 'SIM-', false) as es_simulado,
       {TOTALES}
{JOINS_AGREGADO}
join dm.dim_territorio tr on tr.territorio_key =
     case cast(:nivel as text)
         when 'CANTON' then a.canton_key
         when 'PARROQUIA' then a.parroquia_key
         else a.provincia_key
     end
where {WHERE_AGREGADO}
group by tr.territorio_key, tr.codigo_cartografia, tr.nombre, tr.codigo_origen
order by tr.nombre
"""


@router.get("/cumplimiento/territorio")
def por_territorio(f: FiltrosDep, nivel: NivelTerritorio = NivelTerritorio.provincia):
    params = {**asdict(f), "nivel": nivel.value}
    return armar_resumen(correr(SQL_POR_TERRITORIO, params))


##### catálogo de tipos y subtipos (para los filtros)

SQL_TIPOS = """
select t.tipo_sujeto_cod as tipo_sujeto,
       t.nombre,
       ss.subtipo_cod as subtipo,
       ss.nombre as subtipo_nombre,
       ss.clase_sujeto
from ref.tipo_sujeto t
left join ref.subtipo_sujeto ss on ss.tipo_sujeto_cod = t.tipo_sujeto_cod
order by min(ss.orden) over (partition by t.tipo_sujeto_cod) nulls last, ss.orden
"""


def armar_tipos(filas: list) -> list:
    tipos = {}
    for f in filas:
        nuevo = {"tipo_sujeto": f["tipo_sujeto"], "nombre": f["nombre"], "subtipos": []}
        tipo = tipos.setdefault(f["tipo_sujeto"], nuevo)
        if f["subtipo"]:
            subtipo = {"subtipo": f["subtipo"], "nombre": f["subtipo_nombre"]}
            tipo["subtipos"].append({**subtipo, "clase_sujeto": f["clase_sujeto"]})
    return list(tipos.values())


@router.get("/tipos")
def tipos():
    return armar_tipos(correr(SQL_TIPOS, {}))


##### sujetos obligados

SQL_SUJETOS = """
select s.sujeto_key as id,
       s.nombre_mostrar as nombre,
       s.clase_sujeto,
       ts.tipo_sujeto_cod as tipo_sujeto
from dm.dim_sujeto_obligado s
left join dm.dim_tipo_sujeto ts on ts.tipo_sujeto_key = s.tipo_sujeto_key
left join dm.dim_territorio tr on tr.territorio_key = s.territorio_key
left join dm.dim_territorio tp on tp.territorio_key = tr.provincia_key
left join dm.dim_territorio tc on tc.territorio_key = tr.canton_key
where (cast(:tipo as text) is null or ts.tipo_sujeto_cod = :tipo)
  and (cast(:subtipo as text) is null or s.subtipo_cod = :subtipo)
  and (cast(:provincia as text) is null or tp.codigo_cartografia = :provincia)
  and (cast(:canton as text) is null or tc.codigo_cartografia = :canton)
  and (cast(:parroquia as text) is null
       or (tr.nivel = 'PARROQUIA' and tr.codigo_cartografia = :parroquia))
  and (cast(:anio as int) is null or exists (
        select 1 from dm.fact_cumplimiento f
        join dm.dim_periodo p on p.periodo_key = f.periodo_key and p.publicado
        where f.sujeto_key = s.sujeto_key and p.anio = :anio))
order by s.nombre_mostrar
limit :limite offset :desde
"""


@router.get("/sujetos")
def sujetos(
    f: FiltrosDep,
    limite: int = Query(100, ge=1, le=MAX_LIMITE),
    desde: int = Query(0, ge=0),
):
    return correr(SQL_SUJETOS, {**asdict(f), "limite": limite, "desde": desde})


##### territorios (provincia, cantón y parroquia), en cascada para los filtros

SQL_TERRITORIOS = """
select t.territorio_key as id, t.nivel, t.nombre, t.provincia_nombre, t.canton_nombre,
       t.latitud, t.longitud, t.codigo_cartografia,
       tp.codigo_cartografia as provincia_codigo,
       tc.codigo_cartografia as canton_codigo
from dm.dim_territorio t
left join dm.dim_territorio tp on tp.territorio_key = t.provincia_key
left join dm.dim_territorio tc on tc.territorio_key = t.canton_key
where t.nivel in ('PROVINCIA', 'CANTON', 'PARROQUIA')
  and (cast(:nivel as text) is null or t.nivel = :nivel)
  and (cast(:provincia as text) is null or tp.codigo_cartografia = :provincia)
  and (cast(:canton as text) is null or tc.codigo_cartografia = :canton)
order by t.nivel, t.nombre
"""


@router.get("/territorios")
def territorios(
    nivel: Optional[NivelTerritorio] = None,
    provincia: Optional[str] = Query(None, pattern=r"^\d{2}$"),
    canton: Optional[str] = Query(None, pattern=r"^\d{4}$"),
):
    params = {"nivel": nivel.value if nivel else None, "provincia": provincia, "canton": canton}
    return correr(SQL_TERRITORIOS, params)
