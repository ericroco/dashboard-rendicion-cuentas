import { CLASES_SUJETO, orden_tipo, tipo_corto } from './etiquetas';
import { formato_entero, formato_pct, formato_puntos } from './formato';

describe('formato', () => {
  it('muestra porcentajes con coma decimal y un decimal', () => {
    expect(formato_pct(84.29)).toBe('84,3 %');
    expect(formato_pct(70)).toBe('70,0 %');
  });

  it('un porcentaje que no existe se muestra como "Sin datos"', () => {
    expect(formato_pct(null)).toBe('Sin datos');
    expect(formato_pct(undefined)).toBe('Sin datos');
  });

  it('separa los miles con punto', () => {
    expect(formato_entero(12345)).toBe('12.345');
  });

  it('los puntos de diferencia llevan signo', () => {
    expect(formato_puntos(14.29)).toBe('+14,3 puntos');
    expect(formato_puntos(-3)).toBe('-3,0 puntos');
    expect(formato_puntos(0)).toBe('0,0 puntos');
  });
});

describe('etiquetas', () => {
  it('da el nombre corto de cada tipo y uno por defecto', () => {
    expect(tipo_corto('FUNCION_ESTADO')).toBe('Función del Estado');
    expect(tipo_corto(null)).toBe('Sin clasificar');
  });

  it('el orden de los tipos es fijo', () => {
    expect(orden_tipo('GAD')).toBe(0);
    expect(orden_tipo('SIN_CLASIFICAR')).toBe(3);
  });

  it('traduce la clase de sujeto', () => {
    expect(CLASES_SUJETO['AUTORIDAD']).toBe('Autoridad');
  });
});
