# Dashboard de Rendición de Cuentas

Dashboard web sobre el cumplimiento de la obligación de rendición de cuentas de instituciones y autoridades del Ecuador. Es un proyecto de la UTPL con el Consejo de Participación Ciudadana y Control Social (CPCCS).

Este repositorio cubre solo la Fase 1: el estado de cumplimiento (cumplido o incumplido) de cada sujeto obligado por año.

## Estado

- Todavía no usa datos reales. El acceso a la base del CPCCS está pendiente.
- Para desarrollar se usan datos simulados, marcados en cada fila (`es_simulado`, nombres "simulado", códigos `SIM-*`).
- El cumplimiento sale como "sin determinar" hasta que el CPCCS confirme la regla oficial.
- Los documentos del convenio (requisitos, actas, esquema de la base origen) no están en el repositorio por el acuerdo de confidencialidad.

## Arquitectura

```
Base del CPCCS (PostgreSQL, solo lectura) -> ETL -> Data Mart -> API REST -> dashboard web
```

| Carpeta | Contenido |
|---|---|
| `db/` | Script del Data Mart, datos simulados y un ejecutor de SQL para local |
| `etl/` | Lista blanca de columnas y funciones de transformación |
| `api/` | API en FastAPI: login JWT, consultas, descargas y log de auditoría |
| `web/` | Frontend en Angular con Angular Material y ECharts |
| `tests/` | Pruebas de la parte en Python |

El Data Mart tiene cinco esquemas:

- `ref`: reglas y mapeos que confirma el CPCCS (qué es cumplido, qué es GAD, etc.)
- `dm`: modelo en estrella. Dimensiones de período, tipo de sujeto, territorio, institución y autoridad. Hecho central: cumplimiento.
- `auditoria`: cargas del ETL y logs de acceso a la API
- `administracion`: usuarios y roles del dashboard
- `stg`: área de paso para los datos crudos

## Stack

- PostgreSQL 13 o superior
- Python 3.9 o superior: FastAPI, SQLAlchemy, psycopg, PyJWT, bcrypt, pandas
- Angular 22 (Node.js 22.22.3+ solo para compilar)
- Nginx y AlmaLinux en producción

Todo es de código abierto.

## Puesta en marcha en local

Los comandos son para Windows. En Linux o macOS cambiar `.venv\Scripts\python` por `.venv/bin/python`.

### 1. Entorno de Python

```bash
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
```

### 2. Variables de entorno

Copiar `.env.example` a `.env` y completar `PGUSER`, `PGPASSWORD` y `JWT_SECRET`. Para generar el secreto:

```bash
.venv\Scripts\python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Las variables `ORIGEN_*` todavía no se usan.

### 3. Data Mart

Crear una base vacía llamada `dm_rendicion` (con `createdb dm_rendicion` o desde pgAdmin) y luego cargar el esquema y el catálogo de provincias, cantones y parroquias del INEC:

```bash
.venv\Scripts\python -m db.ejecutar_sql db/datamart.sql
.venv\Scripts\python -m db.ejecutar_sql db/dpa_2026.sql
```

`db/dpa_2026.sql` sale del Clasificador Geográfico Estadístico 2026 del INEC con `python -m db.generar_dpa "<ruta al xlsx>"`.

Para cargar los datos simulados (2022-2025, todas las provincias, cantones y parroquias rurales, 2.624 sujetos obligados de 19 subtipos):

```bash
.venv\Scripts\python -m db.ejecutar_sql db/datos_simulados.sql
```

Los territorios son los reales del INEC; lo simulado son los sujetos obligados y su cumplimiento. El dashboard avisa en todas las páginas que son datos simulados.

Se quitan con `db/borrar_datos_simulados.sql`. El ejecutor se niega a correr si `PGHOST` no es local.

### 4. Usuario para entrar

No hay usuarios cargados. Para crear uno de prueba, generar el hash de la contraseña:

```bash
.venv\Scripts\python -c "from api.seguridad import hashear_password; print(hashear_password('cambiar-esta-clave'))"
```

Y en la base `dm_rendicion`:

```sql
insert into administracion.rol (nombre) values ('consulta');
insert into administracion.usuario (usuario, password_hash) values ('prueba', '<hash>');
insert into administracion.usuario_rol (usuario_id, rol_id)
select u.usuario_id, r.rol_id
from administracion.usuario u, administracion.rol r
where u.usuario = 'prueba' and r.nombre = 'consulta';
```

Los roles definitivos los define el CPCCS.

### 5. API

```bash
.venv\Scripts\python -m uvicorn api.main:app --port 8000
```

La documentación interactiva queda en http://localhost:8000/docs.

### 6. Frontend

```bash
cd web
npm install
npm start
```

Abrir http://localhost:4200. Más detalle en [`web/README.md`](web/README.md).

## Rutas de la API

Todas piden token, menos `/health` y `/periodos`.

| Método | Ruta | Devuelve |
|---|---|---|
| POST | `/auth/token` | Token JWT a partir de usuario y contraseña |
| GET | `/health` | Estado de la conexión a la base |
| GET | `/periodos` | Años publicados |
| GET | `/sujetos` | Sujetos obligados |
| GET | `/cumplimiento` | Estado de cumplimiento por sujeto y año |
| GET | `/cumplimiento/resumen` | Totales por año y tipo de sujeto |
| GET | `/cumplimiento/territorio` | Totales por provincia, cantón o parroquia, con el código del mapa |
| GET | `/cumplimiento/subtipos` | Totales por subtipo de sujeto (GAD municipal, universidad pública, alcalde…) |
| GET | `/tipos` | Tipos y subtipos de sujeto obligado |
| GET | `/territorios` | Provincias y cantones |
| GET | `/descargas/cumplimiento` | Descarga en `csv`, `json` o `xlsx` |

Filtros: `anio`, `tipo_sujeto` (`GAD`, `FUNCION_ESTADO`, `EDUCACION_SUPERIOR`, `SIN_CLASIFICAR`), `subtipo` y territorio por código del INEC (`provincia` de 2 dígitos, `canton` de 4, `parroquia` de 6). `/cumplimiento` y las descargas aceptan además `estado` y `q` (búsqueda por nombre). Paginación con `limite` y `desde`. `/territorios` y `/cumplimiento/territorio` aceptan `nivel` (`PROVINCIA`, `CANTON` o `PARROQUIA`).

## Mapas

`web/public/mapas/` tiene los límites de provincias y cantones que usa el dashboard. Salen del GeoJSON de cantones del INEC (División Político Administrativa 2011) publicado en [HDX](https://data.humdata.org/dataset/json-repository/resource/6fa37b41-ad28-40a6-9641-3b4efd4dbe13).

Para regenerarlos, descargar ese archivo y correr desde `web/`:

```bash
node scripts/generar-mapas.mjs ../ecuador.geojson ../parroquias.geojson
```

Las parroquias salen de la capa "Parroquias del Ecuador" (INEC, DPA 2012) publicada en ArcGIS, y los nombres, del Clasificador Geográfico Estadístico 2026 del INEC (`db/dpa_2026.csv`). Se guarda un archivo por provincia en `web/public/mapas/parroquias/` para que el navegador solo baje la que se está viendo. Los cantones y parroquias creados después de 2012 aparecen en los filtros, pero no tienen polígono en el mapa.

El script corrige nombres mal codificados (Logroño, Rumiñahui), quita franjas sueltas entre cantones, simplifica las formas, une los cantones en provincias y acerca Galápagos al continente. Usa [mapshaper](https://github.com/mbloch/mapshaper) con `npx`, sin agregarlo al proyecto.

Licencia de los límites: [CC BY-IGO 3.0](https://creativecommons.org/licenses/by/3.0/igo/). Los archivos de `web/public/mapas/` son una versión modificada del original con los cambios descritos arriba.

Los datos se cruzan con el mapa por el código INEC (`codigo_cartografia` en `dm.dim_territorio`).

## Pruebas

```bash
.venv\Scripts\python -m pytest
.venv\Scripts\python -m ruff check .
```

Frontend, desde `web/`:

```bash
npm test -- --watch=false
```

## Seguridad

- Las credenciales van en `.env`, que no se sube al repositorio.
- El ETL solo lee las columnas de una lista blanca (`etl/columnas.py`). Las pruebas fallan si aparece una columna prohibida: contraseñas, cédulas, datos de recuperación o rutas a archivos.
- El identificador de las autoridades se guarda como hash.
- La conexión a la base del CPCCS es solo de lectura.
- Las descargas no llevan datos personales y están protegidas contra fórmulas en Excel.
- Cada petición a la API queda registrada en `auditoria.log_acceso_api`.

## Licencia

Por definir con la UTPL y el CPCCS.
