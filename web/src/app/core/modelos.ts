// tipos de las respuestas de la API (api/consultas.py y api/main.py)

export type TipoSujeto = 'GAD' | 'FUNCION_ESTADO' | 'EDUCACION_SUPERIOR' | 'SIN_CLASIFICAR';
export type EstadoCumplimiento = 'CUMPLIDO' | 'INCUMPLIDO' | 'SIN_DETERMINAR';
export type NivelTerritorio = 'PROVINCIA' | 'CANTON' | 'PARROQUIA';
export type FormatoDescarga = 'csv' | 'json' | 'xlsx';

// territorios por su código del INEC (el mismo de los mapas)
export interface Filtros {
  anio: number | null;
  tipo_sujeto: TipoSujeto | null;
  subtipo?: string | null;
  provincia?: string | null;
  canton?: string | null;
}

// solo para la consulta fila a fila
export interface ExtrasConsulta {
  estado: EstadoCumplimiento | null;
  q: string | null;
  parroquia: string | null;
}

export interface SubtipoCatalogo {
  subtipo: string;
  nombre: string;
  clase_sujeto: 'INSTITUCION' | 'AUTORIDAD';
}

export interface TipoCatalogo {
  tipo_sujeto: TipoSujeto;
  nombre: string;
  subtipos: SubtipoCatalogo[];
}

export interface ResumenSubtipo {
  anio: number;
  tipo_sujeto: TipoSujeto;
  subtipo: string;
  nombre: string;
  clase_sujeto: string;
  total: number;
  cumplido: number;
  incumplido: number;
  sin_determinar: number;
  pct_cumplimiento: number | null;
}

export interface Periodo {
  anio: number;
  etiqueta: string;
}

export interface ResumenTipo {
  anio: number;
  tipo_sujeto: TipoSujeto;
  total: number;
  cumplido: number;
  incumplido: number;
  sin_determinar: number;
  pct_cumplimiento: number | null;
}

// codigo es el de cartografía (INEC) y cruza con public/mapas
export interface CumplimientoTerritorio {
  codigo: string | null;
  nombre: string;
  es_simulado: boolean;
  total: number;
  cumplido: number;
  incumplido: number;
  sin_determinar: number;
  pct_cumplimiento: number | null;
}

export interface FilaCumplimiento {
  anio: number;
  sujeto: string;
  clase_sujeto: string;
  tipo_sujeto: TipoSujeto | null;
  subtipo?: string | null;
  provincia?: string | null;
  canton?: string | null;
  parroquia?: string | null;
  tiene_informe: boolean;
  estado_cumplimiento: EstadoCumplimiento;
}

export interface Sujeto {
  id: number;
  nombre: string;
  clase_sujeto: string;
  tipo_sujeto: TipoSujeto | null;
}

export interface Territorio {
  id: number;
  nivel: NivelTerritorio;
  nombre: string;
  provincia_nombre: string | null;
  canton_nombre: string | null;
  latitud: number | null;
  longitud: number | null;
  codigo_cartografia: string | null;
  provincia_codigo?: string | null;
  canton_codigo?: string | null;
}

export interface Pagina<T> {
  filas: T[];
  hay_mas: boolean;
}
