import { ResumenTipo, TipoSujeto } from './modelos';

export interface Totales {
  total: number;
  cumplido: number;
  incumplido: number;
  sin_determinar: number;
  pct_cumplimiento: number | null;
}

const VACIO = { total: 0, cumplido: 0, incumplido: 0, sin_determinar: 0 };

// mismo cálculo que la API: el porcentaje solo cuenta a los sujetos ya determinados
export function sumar(filas: readonly ResumenTipo[]): Totales {
  const suma = filas.reduce(
    (acc, f) => ({
      total: acc.total + f.total,
      cumplido: acc.cumplido + f.cumplido,
      incumplido: acc.incumplido + f.incumplido,
      sin_determinar: acc.sin_determinar + f.sin_determinar,
    }),
    VACIO,
  );
  const determinados = suma.cumplido + suma.incumplido;
  const pct = determinados ? Math.round((10000 * suma.cumplido) / determinados) / 100 : null;
  return { ...suma, pct_cumplimiento: pct };
}

export function filtrar(
  filas: readonly ResumenTipo[],
  anio: number | null,
  tipo: TipoSujeto | null,
): ResumenTipo[] {
  return filas.filter(
    (f) => (anio === null || f.anio === anio) && (tipo === null || f.tipo_sujeto === tipo),
  );
}

export function anios(filas: readonly ResumenTipo[]): number[] {
  return [...new Set(filas.map((f) => f.anio))].sort((a, b) => a - b);
}

export function ultimo_anio(filas: readonly ResumenTipo[]): number | null {
  return anios(filas).at(-1) ?? null;
}

export interface Cambio {
  desde: number;
  hasta: number;
  pct_desde: number;
  pct_hasta: number;
  diferencia: number;
}

// variación del total entre el primer y el último año con datos
export function cambio_total(filas: readonly ResumenTipo[]): Cambio | null {
  const lista = anios(filas);
  if (lista.length < 2) {
    return null;
  }
  const desde = lista[0];
  const hasta = lista[lista.length - 1];
  const pct_desde = sumar(filtrar(filas, desde, null)).pct_cumplimiento;
  const pct_hasta = sumar(filtrar(filas, hasta, null)).pct_cumplimiento;
  if (pct_desde === null || pct_hasta === null) {
    return null;
  }
  const diferencia = Math.round((pct_hasta - pct_desde) * 100) / 100;
  return { desde, hasta, pct_desde, pct_hasta, diferencia };
}
