from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api import consultas, descargas, seguridad
from api.auditoria import middleware_auditoria
from api.db import get_engine

app = FastAPI(title="API Rendición de Cuentas", version="0.2.0")
app.middleware("http")(middleware_auditoria)
app.include_router(seguridad.router)
app.include_router(consultas.router)
app.include_router(descargas.router)


##### salud

@app.get("/health")
def health():
    try:
        with get_engine().connect() as con:
            con.execute(text("select 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Base de datos no disponible") from exc
    return {"estado": "ok"}


##### períodos

@app.get("/periodos")
def periodos():
    # solo los años publicados
    consulta = text(
        "select anio, etiqueta from dm.dim_periodo where publicado order by anio"
    )
    with get_engine().connect() as con:
        filas = con.execute(consulta).mappings().all()
    return [dict(f) for f in filas]
