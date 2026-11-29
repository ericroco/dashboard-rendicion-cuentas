// Prepara los mapas del dashboard a partir del GeoJSON de cantones de HDX (INEC, DPA 2011).
// uso, desde web/: node scripts/generar-mapas.mjs ../ecuador.geojson
// salida: public/mapas/provincias.json y public/mapas/cantones.json

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MAPSHAPER = 'mapshaper@0.8.14';
// fracción de vértices que se conserva al simplificar
const SIMPLIFICAR = '0.08';
// Galápagos se acerca al continente para que el mapa no quede casi todo en mar
const DESPLAZAR_GALAPAGOS = 7.5;
const CODIGO_GALAPAGOS = '20';
const SALIDA = 'public/mapas';

const PROVINCIAS = {
  '01': 'Azuay',
  '02': 'Bolívar',
  '03': 'Cañar',
  '04': 'Carchi',
  '05': 'Cotopaxi',
  '06': 'Chimborazo',
  '07': 'El Oro',
  '08': 'Esmeraldas',
  '09': 'Guayas',
  10: 'Imbabura',
  11: 'Loja',
  12: 'Los Ríos',
  13: 'Manabí',
  14: 'Morona Santiago',
  15: 'Napo',
  16: 'Pastaza',
  17: 'Pichincha',
  18: 'Tungurahua',
  19: 'Zamora Chinchipe',
  20: 'Galápagos',
  21: 'Sucumbíos',
  22: 'Orellana',
  23: 'Santo Domingo de los Tsáchilas',
  24: 'Santa Elena',
  90: 'Zona no delimitada',
};

const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y']);

// ##### nombres

// el archivo trae 'Ð' en lugar de 'Ñ' en algunos cantones (Logroño, Rumiñahui)
function nombre_canton(texto) {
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

function preparar(feature) {
  const p = feature.properties ?? {};
  const { DPA_CANTON: codigo, DPA_DESCAN: nombre, DPA_PROVIN: provincia } = p;
  if (!codigo || !nombre || !provincia || !feature.geometry) {
    throw new Error(`Cantón incompleto en la entrada: ${JSON.stringify(p)}`);
  }
  if (!(provincia in PROVINCIAS)) {
    throw new Error(`Provincia sin nombre conocido: ${provincia}`);
  }
  const geometry =
    provincia === CODIGO_GALAPAGOS
      ? {
          ...feature.geometry,
          coordinates: desplazar(feature.geometry.coordinates, DESPLAZAR_GALAPAGOS),
        }
      : feature.geometry;
  return {
    type: 'Feature',
    properties: { codigo, nombre: nombre_canton(nombre), provincia },
    geometry,
  };
}

// ##### mapshaper: simplifica y une cantones en provincias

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

function guardar(ruta, features) {
  writeFileSync(ruta, JSON.stringify({ type: 'FeatureCollection', features }));
}

function main() {
  const entrada = process.argv[2];
  if (!entrada) {
    throw new Error('uso: node scripts/generar-mapas.mjs <ruta al geojson de cantones>');
  }
  const origen = leer(entrada);
  if (origen.type !== 'FeatureCollection' || !Array.isArray(origen.features)) {
    throw new Error('La entrada no es un FeatureCollection');
  }

  const temporal = mkdtempSync(join(tmpdir(), 'mapas-'));
  try {
    const limpio = join(temporal, 'cantones-limpio.json');
    const cantones = join(temporal, 'cantones.json');
    const provincias = join(temporal, 'provincias.json');
    guardar(limpio, origen.features.map(preparar));

    // -clean quita las franjas sueltas del original; sin eso la simplificación cruza bordes
    const comunes = ['-clean', '-simplify', SIMPLIFICAR, 'keep-shapes'];
    const formato = ['format=geojson', 'precision=0.0001'];
    mapshaper([limpio, ...comunes, '-o', cantones, ...formato]);
    mapshaper([limpio, ...comunes, '-dissolve', 'provincia', '-o', provincias, ...formato]);

    mkdirSync(SALIDA, { recursive: true });
    guardar(join(SALIDA, 'cantones.json'), leer(cantones).features);
    guardar(
      join(SALIDA, 'provincias.json'),
      leer(provincias).features.map((f) => ({
        ...f,
        properties: { codigo: f.properties.provincia, nombre: PROVINCIAS[f.properties.provincia] },
      })),
    );
    console.log(`Listo: ${SALIDA}/provincias.json y ${SALIDA}/cantones.json`);
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
}

main();
