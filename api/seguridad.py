from datetime import datetime, timedelta, timezone
from typing import Annotated, Optional

import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy import text

from api.config import get_config
from api.db import get_engine

ALGORITMO = "HS256"

router = APIRouter(prefix="/auth", tags=["auth"])
esquema_bearer = HTTPBearer(auto_error=False)


class Credenciales(BaseModel):
    usuario: str
    password: str


##### contraseñas y tokens

def hashear_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def password_correcta(password: str, clave_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), clave_hash.encode("utf-8"))
    except ValueError:
        return False


def crear_token(sub: str, rol: str) -> str:
    config = get_config()
    if not config.jwt_secret:
        raise RuntimeError("Falta JWT_SECRET en el entorno")
    vence = datetime.now(timezone.utc) + timedelta(minutes=config.jwt_minutos)
    return jwt.encode({"sub": sub, "rol": rol, "exp": vence}, config.jwt_secret, ALGORITMO)


def buscar_usuario(usuario: str):
    # un solo rol por usuario por ahora; los roles reales dependen del CPCCS
    consulta = text(
        "select u.usuario, u.password_hash as hash, r.nombre as rol "
        "from administracion.usuario u "
        "join administracion.usuario_rol ur on ur.usuario_id = u.usuario_id "
        "join administracion.rol r on r.rol_id = ur.rol_id "
        "where u.usuario = :usuario and u.activo "
        "order by r.rol_id limit 1"
    )
    with get_engine().connect() as con:
        fila = con.execute(consulta, {"usuario": usuario}).mappings().first()
    return dict(fila) if fila else None


##### dependencia para proteger rutas

def usuario_actual(
    request: Request,
    credenciales: Annotated[Optional[HTTPAuthorizationCredentials], Depends(esquema_bearer)],
) -> dict:
    no_autorizado = HTTPException(
        status_code=401,
        detail="Token no válido o vencido",
        headers={"WWW-Authenticate": "Bearer"},
    )
    secreto = get_config().jwt_secret
    if credenciales is None or not secreto:
        raise no_autorizado
    try:
        datos = jwt.decode(credenciales.credentials, secreto, algorithms=[ALGORITMO])
    except jwt.PyJWTError as exc:
        raise no_autorizado from exc
    usuario = {"sub": datos.get("sub"), "rol": datos.get("rol")}
    # el middleware de auditoría lee esto al terminar la petición
    request.state.usuario = usuario
    return usuario


##### login

@router.post("/token")
def login(cred: Credenciales):
    usuario = buscar_usuario(cred.usuario)
    # mismo error si no existe o si la clave es mala
    if usuario is None or not password_correcta(cred.password, usuario["hash"]):
        raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos")
    return {"access_token": crear_token(usuario["usuario"], usuario["rol"]), "token_type": "bearer"}
