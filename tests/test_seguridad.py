import jwt
from fastapi.testclient import TestClient

from api import seguridad
from api.config import get_config
from api.main import app

client = TestClient(app)


def token_de(rol="lector", sub="prueba"):
    return seguridad.crear_token(sub, rol)


def test_token_incluye_sub_rol_y_expiracion():
    datos = jwt.decode(token_de("admin", "eri"), get_config().jwt_secret, algorithms=["HS256"])
    assert datos["sub"] == "eri"
    assert datos["rol"] == "admin"
    assert "exp" in datos


def test_ruta_protegida_sin_token_da_401():
    assert client.get("/sujetos").status_code == 401


def test_token_invalido_da_401():
    resp = client.get("/sujetos", headers={"Authorization": "Bearer basura"})
    assert resp.status_code == 401


def test_token_firmado_con_otra_clave_da_401():
    falso = jwt.encode({"sub": "x", "rol": "admin"}, "otra-clave-distinta-0123456789ab", "HS256")
    resp = client.get("/sujetos", headers={"Authorization": f"Bearer {falso}"})
    assert resp.status_code == 401


def test_token_vencido_da_401():
    vencido = jwt.encode(
        {"sub": "x", "rol": "lector", "exp": 1}, get_config().jwt_secret, "HS256"
    )
    resp = client.get("/sujetos", headers={"Authorization": f"Bearer {vencido}"})
    assert resp.status_code == 401


def test_login_correcto_devuelve_token(monkeypatch):
    clave_hash = seguridad.hashear_password("clave-de-prueba")
    monkeypatch.setattr(
        seguridad, "buscar_usuario", lambda u: {"usuario": u, "hash": clave_hash, "rol": "lector"}
    )
    resp = client.post("/auth/token", json={"usuario": "eri", "password": "clave-de-prueba"})
    assert resp.status_code == 200
    assert resp.json()["token_type"] == "bearer"
    ok = client.get(
        "/sujetos", headers={"Authorization": f"Bearer {resp.json()['access_token']}"}
    )
    assert ok.status_code == 200


def test_login_con_clave_mala_da_401(monkeypatch):
    clave_hash = seguridad.hashear_password("clave-de-prueba")
    monkeypatch.setattr(
        seguridad, "buscar_usuario", lambda u: {"usuario": u, "hash": clave_hash, "rol": "lector"}
    )
    resp = client.post("/auth/token", json={"usuario": "eri", "password": "otra"})
    assert resp.status_code == 401


def test_login_con_usuario_inexistente_da_401(monkeypatch):
    monkeypatch.setattr(seguridad, "buscar_usuario", lambda u: None)
    resp = client.post("/auth/token", json={"usuario": "nadie", "password": "x"})
    assert resp.status_code == 401
