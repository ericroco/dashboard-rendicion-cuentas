import os

# secreto solo para pruebas, antes de que se cargue la configuración
os.environ["JWT_SECRET"] = "secreto-solo-para-pruebas-0123456789abcdef"

import pytest  # noqa: E402

from api import auditoria, consultas  # noqa: E402


@pytest.fixture(autouse=True)
def sin_log_en_bd(monkeypatch):
    # las pruebas no escriben en auditoria.log_acceso_api
    registros = []
    monkeypatch.setattr(auditoria, "guardar_log", registros.append)
    return registros


@pytest.fixture
def sin_datos(monkeypatch):
    # Data Mart vacío, haya o no datos cargados en local
    monkeypatch.setattr(consultas, "correr", lambda consulta, params: [])
