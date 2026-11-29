# Frontend del dashboard

Angular 22 con Angular Material. Se compila a archivos estáticos que sirve Nginx.

## Requisitos

- Node.js 22.22.3+, 24.15+ o 26+ (solo para compilar; en producción basta Nginx)

## Desarrollo

1. Levantar la API desde la raíz del proyecto:

   ```bash
   .venv\Scripts\python -m uvicorn api.main:app --port 8000
   ```

2. En esta carpeta:

   ```bash
   npm install
   npm start
   ```

3. Abrir http://localhost:4200

`proxy.conf.json` manda `/api/*` a la API en el puerto 8000 y le quita el prefijo `/api`.

## Pruebas

```bash
npm test -- --watch=false
npm test -- --watch=false --coverage
```

## Producción

```bash
npm run build
```

El resultado queda en `dist/web/browser`. Nginx sirve esa carpeta en `/` y reenvía `/api/` a la API.

## Estructura

```
src/app/core         sesión, guard, interceptor, acceso a la API, modelos
src/app/compartido   componentes reutilizables (filtros)
src/app/layout       marco: cabecera, navegación, pie
src/app/paginas      una carpeta por página
src/testing          ayudas para las pruebas
```
