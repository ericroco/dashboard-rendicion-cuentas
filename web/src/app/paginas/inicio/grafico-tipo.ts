import type { EChartsCoreOption } from 'echarts/core';

import { FUENTE, SERIE_UNICA, TINTA, TablaDatos } from '../../compartido/grafico/tema';
import { orden_tipo, tipo_corto } from '../../core/etiquetas';
import { formato_entero, formato_pct } from '../../core/formato';
import { ResumenTipo } from '../../core/modelos';

interface PuntoBarra {
  name: string;
  value: number | null;
}

function ordenar(filas: readonly ResumenTipo[]): ResumenTipo[] {
  return [...filas].sort((a, b) => orden_tipo(a.tipo_sujeto) - orden_tipo(b.tipo_sujeto));
}

// ##### barras horizontales: % de cumplimiento por tipo de sujeto

export function opciones_por_tipo(filas: readonly ResumenTipo[]): EChartsCoreOption {
  const ordenadas = ordenar(filas);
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
      axisLabel: { color: TINTA.secundaria, formatter: '{value} %' },
      splitLine: { lineStyle: { color: TINTA.reticula } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: ordenadas.map((f) => tipo_corto(f.tipo_sujeto)),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: TINTA.eje } },
      axisLabel: { color: TINTA.principal },
    },
    series: [
      {
        type: 'bar',
        name: 'Cumplimiento',
        data: ordenadas.map((f) => f.pct_cumplimiento),
        barMaxWidth: 28,
        itemStyle: { color: SERIE_UNICA, borderRadius: [0, 4, 4, 0] },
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

export function tabla_por_tipo(filas: readonly ResumenTipo[]): TablaDatos {
  return {
    columnas: [
      'Tipo de sujeto',
      'Cumplimiento',
      'Cumplidos',
      'Incumplidos',
      'Sin determinar',
      'Total',
    ],
    filas: ordenar(filas).map((f) => [
      tipo_corto(f.tipo_sujeto),
      formato_pct(f.pct_cumplimiento),
      formato_entero(f.cumplido),
      formato_entero(f.incumplido),
      formato_entero(f.sin_determinar),
      formato_entero(f.total),
    ]),
  };
}

export function descripcion_por_tipo(filas: readonly ResumenTipo[], anio: number | null): string {
  const partes = ordenar(filas).map(
    (f) => `${tipo_corto(f.tipo_sujeto)}, ${formato_pct(f.pct_cumplimiento)}`,
  );
  return `Porcentaje de cumplimiento por tipo de sujeto en ${anio}: ${partes.join('; ')}.`;
}
