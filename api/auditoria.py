import json
import logging
import time
import uuid

from fastapi import Request
from sqlalchemy import text

from api.db import get_engine

log = logging.getLogger("api.auditoria")

# parámetros que nunca se guardan en el log
OCULTOS = {"password", "token", "access_token"}


def guardar_log(registro: dict) -> None:
    consulta = text(
        "insert into auditoria.log_acceso_api "
        "(request_id, usuario_sub, rol, ip, metodo, ruta, parametros, status, "
        " duracion_ms, formato_descarga) "
        "values (:request_id, :usuario_sub, :rol, :ip, :metodo, :ruta, "
        " cast(:parametros as jsonb), :status, :duracion_ms, :formato_descarga)"
    )
    with get_engine().begin() as con:
        con.execute(consulta, registro)


def parametros_limpios(request: Request) -> str:
    limpios = {k: v for k, v in request.query_params.items() if k.lower() not in OCULTOS}
    return json.dumps(limpios, ensure_ascii=False)


async def middleware_auditoria(request: Request, call_next):
    inicio = time.perf_counter()
    status = 500
    try:
        respuesta = await call_next(request)
        status = respuesta.status_code
        return respuesta
    finally:
        usuario = getattr(request.state, "usuario", None) or {}
        es_descarga = request.url.path.startswith("/descargas")
        registro = {
            "request_id": str(uuid.uuid4()),
            "usuario_sub": usuario.get("sub"),
            "rol": usuario.get("rol"),
            "ip": request.client.host if request.client else None,
            "metodo": request.method,
            "ruta": request.url.path[:300],
            "parametros": parametros_limpios(request),
            "status": status,
            "duracion_ms": int((time.perf_counter() - inicio) * 1000),
            "formato_descarga": request.query_params.get("formato") if es_descarga else None,
        }
        # si el log falla, la petición no se cae, pero queda el error en consola
        try:
            guardar_log(registro)
        except Exception:
            log.exception("No se pudo guardar el log de acceso")
