import { EstadoCumplimiento, TipoSujeto } from './modelos';

interface EtiquetaTipo {
  valor: TipoSujeto;
  etiqueta: string;
  corta: string;
}

// el orden fija también el color de cada tipo en los gráficos
export const TIPOS_SUJETO: readonly EtiquetaTipo[] = [
  { valor: 'GAD', etiqueta: 'Gobiernos Autónomos Descentralizados', corta: 'GAD' },
  { valor: 'FUNCION_ESTADO', etiqueta: 'Funciones del Estado', corta: 'Función del Estado' },
  { valor: 'EDUCACION_SUPERIOR', etiqueta: 'Educación Superior', corta: 'Educación Superior' },
  { valor: 'SIN_CLASIFICAR', etiqueta: 'Sin clasificar', corta: 'Sin clasificar' },
];

export const ESTADOS: Readonly<Record<EstadoCumplimiento, string>> = {
  CUMPLIDO: 'Cumplido',
  INCUMPLIDO: 'Incumplido',
  SIN_DETERMINAR: 'Sin determinar',
};

export const CLASES_SUJETO: Readonly<Record<string, string>> = {
  INSTITUCION: 'Institución',
  AUTORIDAD: 'Autoridad',
};

export function tipo_corto(tipo: TipoSujeto | null): string {
  return TIPOS_SUJETO.find((t) => t.valor === tipo)?.corta ?? 'Sin clasificar';
}

export function orden_tipo(tipo: TipoSujeto): number {
  return TIPOS_SUJETO.findIndex((t) => t.valor === tipo);
}
