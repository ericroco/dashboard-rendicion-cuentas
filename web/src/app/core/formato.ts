const PORCENTAJE = new Intl.NumberFormat('es-EC', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const ENTERO = new Intl.NumberFormat('es-EC');
const PUNTOS = new Intl.NumberFormat('es-EC', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

// diferencia entre dos porcentajes, con signo
export function formato_puntos(valor: number): string {
  return `${PUNTOS.format(valor)} puntos`;
}

export function formato_pct(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? 'Sin datos' : `${PORCENTAJE.format(valor)} %`;
}

export function formato_entero(valor: number): string {
  return ENTERO.format(valor);
}
