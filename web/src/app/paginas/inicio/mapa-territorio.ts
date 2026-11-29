import type { EChartsCoreOption } from 'echarts/core';

import { MapaCargado, NivelMapa } from '../../compartido/grafico/mapas';
import {
  FUENTE,
  RAMPA_SECUENCIAL,
  SIN_DATOS,
  SUPERFICIE,
  TINTA,
  TablaDatos,
} from '../../compartido/grafico/tema';
import { formato_entero, formato_pct } from '../../core/formato';
import { CumplimientoTerritorio } from '../../core/modelos';

export interface FilaMapa extends CumplimientoTerritorio {
  codigo: string;
  region: string;
}

interface DatoMapa {
  name: string;
  value: number | null;
  fila: FilaMapa;
}

interface PuntoMapa {
  name: string;
  data?: DatoMapa | null;
}

interface NombreNivel {
  singular: string;
  columna: string;
  ninguno: string;
}

export const NOMBRES_NIVEL: Readonly<Record<NivelMapa, NombreNivel>> = {
  PROVINCIA: { singular: 'provincia', columna: 'Provincia', ninguno: 'Ninguna provincia' },
  CANTON: { singular: 'cantón', columna: 'Cantón', ninguno: 'Ningún cantón' },
  PARROQUIA: { singular: 'parroquia', columna: 'Parroquia', ninguno: 'Ninguna parroquia' },
};

const AVISO_SIMULADO = 'Datos simulados: los valores no son reales.';

// ##### cruce de la API con el mapa, por código INEC

export function unir(filas: readonly CumplimientoTerritorio[], mapa: MapaCargado): FilaMapa[] {
  const nombres = new Map(mapa.regiones.map((r) => [r.codigo, r.nombre]));
  return filas
    .filter((f): f is FilaMapa => f.codigo !== null && nombres.has(f.codigo))
    .map((f) => ({ ...f, region: nombres.get(f.codigo) ?? f.nombre }))
    .sort((a, b) => a.region.localeCompare(b.region, 'es'));
}

function texto_tooltip(punto: PuntoMapa, mapa: MapaCargado): string {
  const fila = punto.data?.fila;
  if (!fila) {
    const nombre = mapa.regiones.find((r) => r.codigo === punto.name)?.nombre ?? punto.name;
    return `${nombre}: Sin datos`;
  }
  const lineas = [
    fila.region,
    `Cumplimiento: ${formato_pct(fila.pct_cumplimiento)}`,
    `Cumplidos: ${formato_entero(fila.cumplido)} · Incumplidos: ${formato_entero(fila.incumplido)}` +
      ` · Sin determinar: ${formato_entero(fila.sin_determinar)}`,
  ];
  return (fila.es_simulado ? [...lineas, 'Datos simulados'] : lineas).join('<br/>');
}

// ##### mapa coroplético: % de cumplimiento por territorio

const LEYENDA_SIN_DATOS = {
  type: 'group',
  right: 0,
  bottom: 4,
  children: [
    {
      type: 'rect',
      shape: { x: 0, y: 0, width: 12, height: 12 },
      style: { fill: SIN_DATOS, stroke: TINTA.eje },
    },
    {
      type: 'text',
      x: 18,
      y: 0,
      style: { text: 'Sin datos', fill: TINTA.secundaria, font: `12px ${FUENTE}` },
    },
  ],
};

export function opciones_mapa(filas: readonly FilaMapa[], mapa: MapaCargado): EChartsCoreOption {
  return {
    textStyle: { fontFamily: FUENTE },
    animationDuration: 300,
    tooltip: { trigger: 'item', formatter: (p: PuntoMapa) => texto_tooltip(p, mapa) },
    visualMap: {
      type: 'continuous',
      min: 0,
      max: 100,
      orient: 'horizontal',
      left: 0,
      bottom: 0,
      // corta para que en el celular no choque con la leyenda "Sin datos"
      itemWidth: 12,
      itemHeight: 120,
      text: ['100 %', '0 %'],
      textStyle: { color: TINTA.secundaria },
      inRange: { color: [...RAMPA_SECUENCIAL] },
    },
    graphic: [LEYENDA_SIN_DATOS],
    series: [
      {
        type: 'map',
        map: mapa.id,
        nameProperty: 'codigo',
        // Ecuador está sobre la línea equinoccial: sin achatar
        aspectScale: 1,
        roam: false,
        selectedMode: false,
        top: 0,
        bottom: 40,
        left: 0,
        right: 0,
        itemStyle: { areaColor: SIN_DATOS, borderColor: SUPERFICIE, borderWidth: 1 },
        // al pasar el mouse se marca el borde y el color no cambia
        emphasis: {
          label: { show: false },
          itemStyle: {
            areaColor: null,
            color: null,
            borderColor: TINTA.principal,
            borderWidth: 1.5,
          },
        },
        data: filas.map((f): DatoMapa => ({ name: f.codigo, value: f.pct_cumplimiento, fila: f })),
      },
    ],
  };
}

export function tabla_mapa(filas: readonly FilaMapa[], nivel: NivelMapa = 'PROVINCIA'): TablaDatos {
  return {
    columnas: [
      NOMBRES_NIVEL[nivel].columna,
      'Cumplimiento',
      'Cumplidos',
      'Incumplidos',
      'Sin determinar',
      'Total',
    ],
    filas: filas.map((f) => [
      f.region,
      formato_pct(f.pct_cumplimiento),
      formato_entero(f.cumplido),
      formato_entero(f.incumplido),
      formato_entero(f.sin_determinar),
      formato_entero(f.total),
    ]),
  };
}

// ##### descripción para lectores de pantalla (también se ve bajo el título)

function extremos(ordenadas: readonly FilaMapa[], nivel: NivelMapa): string {
  const dato = (f: FilaMapa) => `${f.region}, ${formato_pct(f.pct_cumplimiento)}`;
  if (ordenadas.length === 0) {
    return `${NOMBRES_NIVEL[nivel].ninguno} tiene todavía el estado determinado.`;
  }
  if (ordenadas.length === 1) {
    return `Solo hay datos de ${dato(ordenadas[0])}.`;
  }
  return `Más alto: ${dato(ordenadas[0])}. Más bajo: ${dato(ordenadas[ordenadas.length - 1])}.`;
}

export function descripcion_mapa(
  filas: readonly FilaMapa[],
  mapa: MapaCargado,
  anio: number | null,
): string {
  const con_pct = filas
    .filter((f) => f.pct_cumplimiento !== null)
    .sort((a, b) => (b.pct_cumplimiento ?? 0) - (a.pct_cumplimiento ?? 0));
  const zonas = mapa.regiones.length;
  const sin_datos = zonas - con_pct.length;
  const texto = [
    `Porcentaje de cumplimiento por ${NOMBRES_NIVEL[mapa.nivel].singular} en ${anio}.`,
    extremos(con_pct, mapa.nivel),
    sin_datos > 0 ? `Sin datos en ${sin_datos} de las ${zonas} zonas del mapa.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return filas.some((f) => f.es_simulado) ? `${AVISO_SIMULADO} ${texto}` : texto;
}
