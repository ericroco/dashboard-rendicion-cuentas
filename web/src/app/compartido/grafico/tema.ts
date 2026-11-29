import { TipoSujeto } from '../../core/modelos';

// paleta validada para daltonismo; el color sigue al tipo, nunca a su posición
export const COLOR_TIPO: Readonly<Record<TipoSujeto, string>> = {
  GAD: '#257de0',
  FUNCION_ESTADO: '#f47230',
  EDUCACION_SUPERIOR: '#00b894',
  SIN_CLASIFICAR: '#f2a600',
};

export const SERIE_UNICA = '#257de0';

export const TINTA = {
  principal: '#191919',
  secundaria: '#666666',
  reticula: '#e7e7e7',
  eje: '#c2c2c2',
} as const;

export const FUENTE = 'Roboto, system-ui, sans-serif';

export interface TablaDatos {
  columnas: readonly string[];
  filas: readonly (readonly string[])[];
}
