// datos inventados solo para las pruebas
import { FilaCumplimiento, ResumenTipo, TipoSujeto } from '../app/core/modelos';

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

// jsdom no trae ResizeObserver (lo usa ngx-echarts) ni canvas (ECharts mide texto con él)
export function preparar_echarts(): void {
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null });
}
