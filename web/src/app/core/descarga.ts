import { Filtros, FormatoDescarga } from './modelos';

// la descarga pide token, por eso no basta un enlace directo
export function guardar_archivo(archivo: Blob, nombre: string): void {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}

export function nombre_descarga(formato: FormatoDescarga, filtros: Filtros): string {
  const anio = filtros.anio ?? 'todos-los-anios';
  const tipo = filtros.tipo_sujeto?.toLowerCase() ?? 'todos-los-tipos';
  return `cumplimiento_${anio}_${tipo}.${formato}`;
}
