import type { EChartsCoreOption } from 'echarts/core';

import { FUENTE, SERIE_UNICA, TINTA, TablaDatos } from '../../compartido/grafico/tema';
import { orden_tipo, tipo_corto } from '../../core/etiquetas';
import { formato_entero, formato_pct } from '../../core/formato';
import { ResumenSubtipo, ResumenTipo } from '../../core/modelos';

interface PuntoBarra {
  name: string;
  value: number | null;
}

interface Barra {
  nombre: string;
  pct: number | null;
}

type ConTotales = Pick<
  ResumenTipo,
  'pct_cumplimiento' | 'cumplido' | 'incumplido' | 'sin_determinar' | 'total'
>;

const COLUMNAS_TOTALES = ['Cumplimiento', 'Cumplidos', 'Incumplidos', 'Sin determinar', 'Total'];

function ordenar(filas: readonly ResumenTipo[]): ResumenTipo[] {
  return [...filas].sort((a, b) => orden_tipo(a.tipo_sujeto) - orden_tipo(b.tipo_sujeto));
}

function celdas_totales(f: ConTotales): string[] {
  return [
    formato_pct(f.pct_cumplimiento),
    formato_entero(f.cumplido),
    formato_entero(f.incumplido),
    formato_entero(f.sin_determinar),
    formato_entero(f.total),
  ];
}

// ##### barras horizontales de % de cumplimiento (por tipo o por subtipo)

function opciones_barras(barras: readonly Barra[]): EChartsCoreOption {
  return {
    textStyle: { fontFamily: FUENTE },
    animationDuration: 300,
    grid: { left: 8, right: 72, top: 8, bottom: 36, containLabel: true },
    tooltip: {
      trigger: 'item',
      formatter: (punto: PuntoBarra) => `${punto.name}: ${formato_pct(punto.value)}`,
    },
    xAxis: {
      type: 'value',
      min: 0,
      max: 100,
      name: 'Porcentaje de cumplimiento',
      nameLocation: 'middle',
      nameGap: 28,
      nameTextStyle: { color: TINTA.secundaria },
      // en pantallas angostas se ocultan las marcas que se encimarían
      axisLabel: { color: TINTA.secundaria, formatter: '{value} %', hideOverlap: true },
      splitLine: { lineStyle: { color: TINTA.reticula } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: barras.map((b) => b.nombre),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: TINTA.eje } },
      axisLabel: { color: TINTA.principal, width: 160, overflow: 'break' },
    },
    series: [
      {
        type: 'bar',
        name: 'Cumplimiento',
        data: barras.map((b) => b.pct),
        barMaxWidth: 24,
        itemStyle: { color: SERIE_UNICA, borderRadius: [0, 3, 3, 0] },
        label: {
          show: true,
          position: 'right',
          color: TINTA.principal,
          formatter: (punto: PuntoBarra) => formato_pct(punto.value),
        },
      },
    ],
  };
}

export function opciones_por_tipo(filas: readonly ResumenTipo[]): EChartsCoreOption {
  return opciones_barras(
    ordenar(filas).map((f) => ({ nombre: tipo_corto(f.tipo_sujeto), pct: f.pct_cumplimiento })),
  );
}

export function tabla_por_tipo(filas: readonly ResumenTipo[]): TablaDatos {
  return {
    columnas: ['Tipo de sujeto', ...COLUMNAS_TOTALES],
    filas: ordenar(filas).map((f) => [tipo_corto(f.tipo_sujeto), ...celdas_totales(f)]),
  };
}

export function descripcion_por_tipo(filas: readonly ResumenTipo[], anio: number | null): string {
  const partes = ordenar(filas).map(
    (f) => `${tipo_corto(f.tipo_sujeto)}, ${formato_pct(f.pct_cumplimiento)}`,
  );
  return `Porcentaje de cumplimiento por tipo de sujeto en ${anio}: ${partes.join('; ')}.`;
}

// ##### dentro de un tipo: cada subtipo por separado (un municipio no se mide como una universidad)

export function opciones_por_subtipo(filas: readonly ResumenSubtipo[]): EChartsCoreOption {
  return opciones_barras(filas.map((f) => ({ nombre: f.nombre, pct: f.pct_cumplimiento })));
}

export function tabla_por_subtipo(filas: readonly ResumenSubtipo[]): TablaDatos {
  return {
    columnas: ['Subtipo', ...COLUMNAS_TOTALES],
    filas: filas.map((f) => [f.nombre, ...celdas_totales(f)]),
  };
}

export function descripcion_por_subtipo(
  filas: readonly ResumenSubtipo[],
  anio: number | null,
): string {
  const partes = filas.map((f) => `${f.nombre}, ${formato_pct(f.pct_cumplimiento)}`);
  return `Porcentaje de cumplimiento por subtipo en ${anio}: ${partes.join('; ')}.`;
}
