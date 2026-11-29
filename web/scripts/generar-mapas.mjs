// Prepara los mapas del dashboard.
// Polígonos: cantones (HDX, INEC DPA 2011) y parroquias (INEC DPA 2012, vía ArcGIS).
// Nombres: Clasificador Geográfico Estadístico 2026 del INEC (db/dpa_2026.csv).
// uso, desde web/: node scripts/generar-mapas.mjs ../ecuador.geojson ../parroquias.geojson
// salida: public/mapas/provincias.json, cantones.json y parroquias/<provincia>.json

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MAPSHAPER = 'mapshaper@0.8.14';
// fracción de vértices que se conserva al simplificar
const SIMPLIFICAR = '0.08';
const SIMPLIFICAR_PARROQUIAS = '0.05';
// Galápagos se acerca al continente para que el mapa no quede casi todo en mar
const DESPLAZAR_GALAPAGOS = 7.5;
const CODIGO_GALAPAGOS = '20';
const ZONA_NO_DELIMITADA = '90';
const SALIDA = 'public/mapas';
const CATALOGO = '../db/dpa_2026.csv';

// cantones que cambiaron de código entre la DPA de los polígonos y la de 2026
const EQUIVALENCIAS = {
  '0808': '2302', // La Concordia pasó de Esmeraldas a Santo Domingo de los Tsáchilas
};

const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'en']);

// ##### nombres: los del INEC 2026; si el código no está, el original corregido

function campos_csv(linea) {
  const campos = [];
  let actual = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (comillas && c === '"' && linea[i + 1] === '"') {
      actual += '"';
      i++;
    } else if (c === '"') {
      comillas = !comillas;
    } else if (c === ',' && !comillas) {
      campos.push(actual);
      actual = '';
    } else {
      actual += c;
    }
  }
  return [...campos, actual];
}

function leer_catalogo(ruta) {
  const [, ...lineas] = readFileSync(ruta, 'utf-8').trim().split(/\r?\n/);
  return new Map(lineas.map((l) => campos_csv(l)).map(([codigo, , nombre]) => [codigo, nombre]));
}

// el archivo de cantones trae 'Ð' en lugar de 'Ñ' en algunos nombres
function nombre_propio(texto) {
  return texto
    .replaceAll('Ð', 'Ñ')
    .toLowerCase()
    .split(' ')
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

// ##### geometría

function desplazar(coordenadas, dx) {
  if (typeof coordenadas[0] === 'number') {
    return [coordenadas[0] + dx, coordenadas[1]];
  }
  return coordenadas.map((c) => desplazar(c, dx));
}

function ubicar(geometry, provincia) {
  return provincia === CODIGO_GALAPAGOS
    ? { ...geometry, coordinates: desplazar(geometry.coordinates, DESPLAZAR_GALAPAGOS) }
    : geometry;
}

function exigir(feature, campos) {
  const p = feature.properties ?? {};
  if (!feature.geometry || campos.some((c) => !p[c])) {
    throw new Error(`Polígono incompleto en la entrada: ${JSON.stringify(p)}`);
  }
  return p;
}

// ##### preparación de cada nivel

function preparar_canton(feature, catalogo) {
  const p = exigir(feature, ['DPA_CANTON', 'DPA_DESCAN']);
  const codigo = EQUIVALENCIAS[p.DPA_CANTON] ?? p.DPA_CANTON;
  const provincia = codigo.slice(0, 2);
  const nombre =
    provincia === ZONA_NO_DELIMITADA
      ? 'Zona no delimitada'
      : (catalogo.get(codigo) ?? nombre_propio(p.DPA_DESCAN));
  return {
    type: 'Feature',
    properties: { codigo, nombre, provincia },
    geometry: ubicar(feature.geometry, provincia),
  };
}

function preparar_parroquia(feature, catalogo) {
  const p = exigir(feature, ['DPA_PARROQ', 'DPA_DESPAR']);
  const canton_original = p.DPA_PARROQ.slice(0, 4);
  const canton = EQUIVALENCIAS[canton_original] ?? canton_original;
  const codigo = canton + p.DPA_PARROQ.slice(4);
  const provincia = codigo.slice(0, 2);
  const nombre = catalogo.get(codigo) ?? nombre_propio(p.DPA_DESPAR);
  return {
    type: 'Feature',
    properties: { codigo, nombre, canton, provincia },
    geometry: ubicar(feature.geometry, provincia),
  };
}

function nombre_provincia(codigo, catalogo) {
  return codigo === ZONA_NO_DELIMITADA ? 'Zona no delimitada' : (catalogo.get(codigo) ?? codigo);
}

// ##### mapshaper: limpia, simplifica, une y separa

function mapshaper(argumentos) {
  // en Windows npx es un .cmd y necesita shell, así que se arma un solo comando entre comillas
  const comando = `npx -y ${MAPSHAPER} ${argumentos.map((a) => `"${a}"`).join(' ')}`;
  const r = spawnSync(comando, { stdio: 'inherit', shell: true });
  if (r.status !== 0) {
    throw new Error(`mapshaper terminó con código ${r.status}`);
  }
}

function leer(ruta) {
  return JSON.parse(readFileSync(ruta, 'utf-8'));
}

function coleccion(ruta) {
  const datos = leer(ruta);
  if (datos.type !== 'FeatureCollection' || !Array.isArray(datos.features)) {
    throw new Error(`${ruta} no es un FeatureCollection`);
  }
  return datos.features;
}

function guardar(ruta, features) {
  writeFileSync(ruta, JSON.stringify({ type: 'FeatureCollection', features }));
}

const FORMATO = ['format=geojson', 'precision=0.0001'];

function cantones_y_provincias(entrada, temporal, catalogo) {
  const limpio = join(temporal, 'cantones-limpio.json');
  const cantones = join(temporal, 'cantones.json');
  const provincias = join(temporal, 'provincias.json');
  guardar(
    limpio,
    coleccion(entrada).map((f) => preparar_canton(f, catalogo)),
  );

  // -clean quita las franjas sueltas del original; sin eso la simplificación cruza bordes
  const comunes = ['-clean', '-simplify', SIMPLIFICAR, 'keep-shapes'];
  mapshaper([limpio, ...comunes, '-o', cantones, ...FORMATO]);
  mapshaper([limpio, ...comunes, '-dissolve', 'provincia', '-o', provincias, ...FORMATO]);

  guardar(join(SALIDA, 'cantones.json'), leer(cantones).features);
  guardar(
    join(SALIDA, 'provincias.json'),
    leer(provincias).features.map((f) => ({
      ...f,
      properties: {
        codigo: f.properties.provincia,
        nombre: nombre_provincia(f.properties.provincia, catalogo),
      },
    })),
  );
}

// un archivo por provincia: el mapa solo baja las parroquias que va a mostrar
function parroquias_por_provincia(entrada, temporal, catalogo) {
  const limpio = join(temporal, 'parroquias-limpio.json');
  const partes = join(temporal, 'parroquias');
  mkdirSync(partes);
  guardar(
    limpio,
    coleccion(entrada).map((f) => preparar_parroquia(f, catalogo)),
  );
  mapshaper([
    limpio,
    '-clean',
    '-simplify',
    SIMPLIFICAR_PARROQUIAS,
    'keep-shapes',
    '-split',
    'provincia',
    '-o',
    `${partes}/`,
    ...FORMATO,
  ]);

  const destino = join(SALIDA, 'parroquias');
  rmSync(destino, { recursive: true, force: true });
  mkdirSync(destino, { recursive: true });
  for (const archivo of readdirSync(partes)) {
    const provincia = archivo.match(/(\d{2})\.json$/)?.[1];
    if (!provincia) {
      throw new Error(`Archivo inesperado de mapshaper: ${archivo}`);
    }
    guardar(join(destino, `${provincia}.json`), leer(join(partes, archivo)).features);
  }
}

function main() {
  const [, , entrada_cantones, entrada_parroquias] = process.argv;
  if (!entrada_cantones || !entrada_parroquias) {
    throw new Error(
      'uso: node scripts/generar-mapas.mjs <geojson de cantones> <geojson de parroquias>',
    );
  }
  const catalogo = leer_catalogo(CATALOGO);
  const temporal = mkdtempSync(join(tmpdir(), 'mapas-'));
  try {
    mkdirSync(SALIDA, { recursive: true });
    cantones_y_provincias(entrada_cantones, temporal, catalogo);
    parroquias_por_provincia(entrada_parroquias, temporal, catalogo);
    console.log(`Listo: ${SALIDA}/provincias.json, cantones.json y parroquias/*.json`);
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
}

main();
