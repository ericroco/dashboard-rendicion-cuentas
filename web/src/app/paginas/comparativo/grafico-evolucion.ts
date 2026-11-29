import type { EChartsCoreOption } from 'echarts/core';

import { COLOR_TIPO, FUENTE, TINTA, TablaDatos } from '../../compartido/grafico/tema';
import { TIPOS_SUJETO } from '../../core/etiquetas';
import { formato_pct } from '../../core/formato';
import { ResumenTipo } from '../../core/modelos';
import { anios, filtrar, sumar } from '../../core/resumen';

function tipos_presentes(filas: readonly ResumenTipo[]) {
  return TIPOS_SUJETO.filter((t) => filas.some((f) => f.tipo_sujeto === t.valor));
}

function valor(filas: readonly ResumenTipo[], anio: number, tipo: string): number | null {
  return filas.find((f) => f.anio === anio && f.tipo_sujeto === tipo)?.pct_cumplimiento ?? null;
}

// el eje arranca 10 puntos bajo el mínimo: las líneas muestran cambio, no tamaño
function piso_eje(filas: readonly ResumenTipo[]): number {
  const valores = filas.map((f) => f.pct_cumplimiento).filter((v): v is number => v !== null);
  return valores.length ? Math.max(0, Math.floor(Math.min(...valores) / 10) * 10 - 10) : 0;
}

// ##### líneas: % de cumplimiento por año, una por tipo de sujeto

export function opciones_evolucion(filas: readonly ResumenTipo[]): EChartsCoreOption {
  const lista = anios(filas);
  return {
    textStyle: { fontFamily: FUENTE },
    animationDuration: 300,
    legend: {
      top: 0,
      left: 0,
      icon: 'roundRect',
      itemWidth: 12,
      itemHeight: 12,
      textStyle: { color: TINTA.secundaria },
    },
    grid: { left: 8, right: 132, top: 44, bottom: 36, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'line', lineStyle: { color: TINTA.eje } },
      valueFormatter: (v: number | null) => formato_pct(v),
    },
    xAxis: {
      type: 'category',
      data: lista.map(String),
      boundaryGap: false,
      name: 'Período',
      nameLocation: 'middle',
      nameGap: 28,
      nameTextStyle: { color: TINTA.secundaria },
      axisTick: { show: false },
      axisLine: { lineStyle: { color: TINTA.eje } },
      axisLabel: { color: TINTA.secundaria },
    },
    yAxis: {
      type: 'value',
      min: piso_eje(filas),
      max: 100,
      name: 'Cumplimiento (%)',
      nameTextStyle: { color: TINTA.secundaria, align: 'left' },
      axisLabel: { color: TINTA.secundaria, formatter: '{value} %' },
      splitLine: { lineStyle: { color: TINTA.reticula } },
    },
    series: tipos_presentes(filas).map((tipo) => ({
      type: 'line',
      name: tipo.corta,
      data: lista.map((anio) => valor(filas, anio, tipo.valor)),
      lineStyle: { width: 2 },
      symbol: 'circle',
      symbolSize: 8,
      itemStyle: { color: COLOR_TIPO[tipo.valor], borderColor: '#ffffff', borderWidth: 2 },
      endLabel: { show: true, formatter: '{a}', color: TINTA.principal },
      emphasis: { focus: 'series' },
    })),
  };
}

export function tabla_evolucion(filas: readonly ResumenTipo[]): TablaDatos {
  const tipos = tipos_presentes(filas);
  return {
    columnas: ['Período', ...tipos.map((t) => t.corta), 'Total'],
    filas: anios(filas).map((anio) => [
      String(anio),
      ...tipos.map((t) => formato_pct(valor(filas, anio, t.valor))),
      formato_pct(sumar(filtrar(filas, anio, null)).pct_cumplimiento),
    ]),
  };
}

export function descripcion_evolucion(filas: readonly ResumenTipo[]): string {
  const lista = anios(filas);
  if (lista.length === 0) {
    return 'No hay datos para comparar.';
  }
  const primero = lista[0];
  const ultimo = lista[lista.length - 1];
  const partes = tipos_presentes(filas).map(
    (t) =>
      `${t.corta}, de ${formato_pct(valor(filas, primero, t.valor))} ` +
      `a ${formato_pct(valor(filas, ultimo, t.valor))}`,
  );
  return `Porcentaje de cumplimiento entre ${primero} y ${ultimo}: ${partes.join('; ')}.`;
}
