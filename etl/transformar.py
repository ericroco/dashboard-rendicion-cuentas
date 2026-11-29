import hashlib
from typing import NamedTuple, Optional, Sequence

SIN_CLASIFICAR = "SIN_CLASIFICAR"


class MapaEstado(NamedTuple):
    regla_id: int
    origen_tabla: str
    estado_origen: Optional[str]
    verificador_origen: Optional[str]
    tiene_informe: Optional[bool]
    estado_cumplimiento: str
    confirmado: bool


class MapaTipoSujeto(NamedTuple):
    fun_cod: Optional[int]
    inst_tip_des: Optional[str]
    inst_des_udaf: Optional[str]
    tipo_sujeto_cod: str
    prioridad: int
    confirmado: bool


##### estado de cumplimiento

def _coincide(valor_mapa, valor_real) -> bool:
    # None en el mapa significa "cualquier valor"
    return valor_mapa is None or valor_mapa == valor_real


def derivar_estado_cumplimiento(
    origen_tabla: str,
    estado_origen: Optional[str],
    verificador_origen: Optional[str],
    tiene_informe: bool,
    mapas: Sequence[MapaEstado],
) -> tuple[Optional[str], Optional[int]]:
    # solo cuentan los mapeos confirmados por el CPCCS
    for mapa in mapas:
        if not mapa.confirmado or mapa.origen_tabla != origen_tabla:
            continue
        if (
            _coincide(mapa.estado_origen, estado_origen)
            and _coincide(mapa.verificador_origen, verificador_origen)
            and _coincide(mapa.tiene_informe, tiene_informe)
        ):
            return mapa.estado_cumplimiento, mapa.regla_id
    return None, None


##### tipo de sujeto

def asignar_tipo_sujeto(
    fun_cod: Optional[int],
    inst_tip_des: Optional[str],
    inst_des_udaf: Optional[str],
    mapas: Sequence[MapaTipoSujeto],
) -> str:
    candidatos = [
        m
        for m in mapas
        if m.confirmado
        and _coincide(m.fun_cod, fun_cod)
        and _coincide(m.inst_tip_des, inst_tip_des)
        and _coincide(m.inst_des_udaf, inst_des_udaf)
    ]
    if not candidatos:
        return SIN_CLASIFICAR
    return min(candidatos, key=lambda m: m.prioridad).tipo_sujeto_cod


##### identificador

def hash_identificador(valor: str, sal: str) -> str:
    return hashlib.sha256(f"{sal}:{valor}".encode()).hexdigest()
