import { TipoSujeto } from '../../core/modelos';

// paleta validada para daltonismo; el color sigue al tipo, nunca a su posición
export const COLOR_TIPO: Readonly<Record<TipoSujeto, string>> = {
  GAD: '#257de0',
  FUNCION_ESTADO: '#f47230',
  EDUCACION_SUPERIOR: '#00b894',
  SIN_CLASIFICAR: '#f2a600',
};

export const SERIE_UNICA = '#257de0';

// escala secuencial de un solo tono (azul, de claro a oscuro) para magnitudes como el %
export const RAMPA_SECUENCIAL: readonly string[] = [
  '#cce3fd',
  '#84b9f3',
  '#338ced',
  '#1b64be',
  '#0e3d7e',
];

// zonas del mapa sin datos: gris neutro, fuera de la escala
export const SIN_DATOS = '#e7e7e7';

export const SUPERFICIE = '#ffffff';

export const TINTA = {
  principal: '#191919',
  secundaria: '#666666',
  reticula: '#e7e7e7',
  eje: '#c2c2c2',
} as const;

export const FUENTE = "'Source Sans 3', system-ui, sans-serif";

export interface TablaDatos {
  columnas: readonly string[];
  filas: readonly (readonly string[])[];
}
