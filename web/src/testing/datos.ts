// datos inventados solo para las pruebas
import { ColeccionMapa, RegionMapa } from '../app/compartido/grafico/mapas';
import { HttpTestingController } from '@angular/common/http/testing';

import {
  CumplimientoTerritorio,
  FilaCumplimiento,
  Periodo,
  ResumenTipo,
  Territorio,
  TipoCatalogo,
  TipoSujeto,
} from '../app/core/modelos';

export function fila_resumen(
  anio: number,
  tipo_sujeto: TipoSujeto,
  cumplido: number,
  incumplido: number,
  sin_determinar = 0,
): ResumenTipo {
  const determinados = cumplido + incumplido;
  return {
    anio,
    tipo_sujeto,
    total: cumplido + incumplido + sin_determinar,
    cumplido,
    incumplido,
    sin_determinar,
    pct_cumplimiento: determinados ? Math.round((10000 * cumplido) / determinados) / 100 : null,
  };
}

// 2024: 70,0 % en total; 2025: 84,3 % en total
export const RESUMEN_PRUEBA: readonly ResumenTipo[] = [
  fila_resumen(2024, 'GAD', 60, 40),
  fila_resumen(2024, 'FUNCION_ESTADO', 45, 5),
  fila_resumen(2025, 'FUNCION_ESTADO', 48, 2),
  fila_resumen(2025, 'GAD', 70, 20, 10),
];

export function fila_cumplimiento(sujeto: string): FilaCumplimiento {
  return {
    anio: 2025,
    sujeto,
    clase_sujeto: 'INSTITUCION',
    tipo_sujeto: 'GAD',
    tiene_informe: true,
    estado_cumplimiento: 'CUMPLIDO',
  };
}

export function fila_territorio(
  codigo: string | null,
  nombre: string,
  cumplido: number,
  incumplido: number,
  sin_determinar = 0,
  es_simulado = false,
): CumplimientoTerritorio {
  const { total, pct_cumplimiento } = fila_resumen(
    2025,
    'GAD',
    cumplido,
    incumplido,
    sin_determinar,
  );
  return {
    codigo,
    nombre,
    es_simulado,
    total,
    cumplido,
    incumplido,
    sin_determinar,
    pct_cumplimiento,
  };
}

// 01: 80 %, 02: 50 %, 03 sin estado determinado; 99 no existe en el mapa
export const TERRITORIO_PRUEBA: readonly CumplimientoTerritorio[] = [
  fila_territorio('02', 'Provincia dos', 5, 5),
  fila_territorio('01', 'Provincia uno', 8, 2),
  fila_territorio('03', 'Provincia tres', 0, 0, 4),
  fila_territorio('99', 'Fuera del mapa', 1, 0),
];

const REGIONES_PRUEBA: readonly RegionMapa[] = [
  { codigo: '01', nombre: 'Azuay' },
  { codigo: '02', nombre: 'Bolívar' },
  { codigo: '03', nombre: 'Cañar' },
  { codigo: '04', nombre: 'Carchi' },
];

// cuatro cuadrados en fila; 04 queda sin datos en TERRITORIO_PRUEBA
export const MAPA_PRUEBA: ColeccionMapa = {
  type: 'FeatureCollection',
  features: REGIONES_PRUEBA.map((properties, i) => ({
    type: 'Feature',
    properties,
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [i, 0],
          [i + 1, 0],
          [i + 1, 1],
          [i, 1],
          [i, 0],
        ],
      ],
    },
  })),
};

export const TIPOS_PRUEBA: readonly TipoCatalogo[] = [
  {
    tipo_sujeto: 'GAD',
    nombre: 'GAD',
    subtipos: [{ subtipo: 'GAD_MUNICIPAL', nombre: 'GAD municipal', clase_sujeto: 'INSTITUCION' }],
  },
];

export function territorio(codigo: string, nombre: string): Territorio {
  const nivel = codigo.length === 2 ? 'PROVINCIA' : codigo.length === 4 ? 'CANTON' : 'PARROQUIA';
  return {
    id: Number(codigo),
    nivel,
    nombre,
    provincia_nombre: null,
    canton_nombre: null,
    latitud: null,
    longitud: null,
    codigo_cartografia: codigo,
    provincia_codigo: codigo.slice(0, 2),
    canton_codigo: codigo.length > 2 ? codigo.slice(0, 4) : null,
  };
}

export const PROVINCIAS_PRUEBA: readonly Territorio[] = [
  territorio('01', 'Azuay'),
  territorio('11', 'Loja'),
];

// la barra de filtros y el marco piden períodos, tipos y territorios al iniciar
export function responder_catalogos(
  control: HttpTestingController,
  periodos: readonly Periodo[] | null = [],
): void {
  if (periodos) {
    control.match('/api/periodos').forEach((p) => p.flush(periodos));
  }
  control.match('/api/tipos').forEach((p) => p.flush(TIPOS_PRUEBA));
  control.match((r) => r.url === '/api/territorios').forEach((p) => p.flush(PROVINCIAS_PRUEBA));
}

// jsdom no trae ResizeObserver (lo usa ngx-echarts) ni canvas (ECharts mide texto con él)
export function preparar_echarts(): void {
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null });
}
