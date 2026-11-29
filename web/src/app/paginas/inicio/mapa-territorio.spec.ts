import { MAPA_PRUEBA, TERRITORIO_PRUEBA, fila_territorio } from '../../../testing/datos';
import { MapaCargado } from '../../compartido/grafico/mapas';
import { descripcion_mapa, opciones_mapa, tabla_mapa, unir } from './mapa-territorio';

const MAPA: MapaCargado = {
  id: 'ecuador-provincias',
  nivel: 'PROVINCIA',
  regiones: MAPA_PRUEBA.features.map((feature) => feature.properties),
};

interface DatoMapa {
  name: string;
  value: number | null;
}

interface OpcionesMapa {
  visualMap: { min: number; max: number };
  series: { map: string; nameProperty: string; aspectScale: number; data: DatoMapa[] }[];
  tooltip: { formatter: (p: { name: string; data?: DatoMapa }) => string };
}

describe('mapa por provincia', () => {
  const filas = unir(TERRITORIO_PRUEBA, MAPA);
  const opciones = opciones_mapa(filas, MAPA) as unknown as OpcionesMapa;

  it('cruza con el mapa por código y deja fuera lo que no tiene región', () => {
    expect(filas.map((f) => [f.codigo, f.region])).toEqual([
      ['01', 'Azuay'],
      ['02', 'Bolívar'],
      ['03', 'Cañar'],
    ]);
  });

  it('pinta el % con una escala fija de 0 a 100', () => {
    expect(opciones.visualMap.min).toBe(0);
    expect(opciones.visualMap.max).toBe(100);
    expect(opciones.series[0].map).toBe('ecuador-provincias');
    expect(opciones.series[0].nameProperty).toBe('codigo');
    expect(opciones.series[0].aspectScale).toBe(1);
    expect(opciones.series[0].data.map((d) => [d.name, d.value])).toEqual([
      ['01', 80],
      ['02', 50],
      ['03', null],
    ]);
  });

  it('tooltip en español, también donde no hay datos', () => {
    const azuay = opciones.series[0].data[0];
    expect(opciones.tooltip.formatter({ name: '01', data: azuay })).toBe(
      'Azuay<br/>Cumplimiento: 80,0 %<br/>Cumplidos: 8 · Incumplidos: 2 · Sin determinar: 0',
    );
    expect(opciones.tooltip.formatter({ name: '04' })).toBe('Carchi: Sin datos');
  });

  it('arma la tabla equivalente ordenada por provincia', () => {
    expect(tabla_mapa(filas)).toEqual({
      columnas: [
        'Provincia',
        'Cumplimiento',
        'Cumplidos',
        'Incumplidos',
        'Sin determinar',
        'Total',
      ],
      filas: [
        ['Azuay', '80,0 %', '8', '2', '0', '10'],
        ['Bolívar', '50,0 %', '5', '5', '0', '10'],
        ['Cañar', 'Sin datos', '0', '0', '4', '4'],
      ],
    });
  });

  it('describe el mapa: más alto, más bajo y zonas sin datos', () => {
    expect(descripcion_mapa(filas, MAPA, 2025)).toBe(
      'Porcentaje de cumplimiento por provincia en 2025. Más alto: Azuay, 80,0 %. ' +
        'Más bajo: Bolívar, 50,0 %. Sin datos en 2 de las 4 zonas del mapa.',
    );
  });

  it('avisa en la descripción y en el tooltip cuando los datos son simulados', () => {
    const simuladas = unir([fila_territorio('01', 'Provincia simulada 01', 1, 1, 0, true)], MAPA);
    const opciones_simuladas = opciones_mapa(simuladas, MAPA) as unknown as OpcionesMapa;
    const dato = opciones_simuladas.series[0].data[0];

    expect(descripcion_mapa(simuladas, MAPA, 2025)).toBe(
      'Datos simulados: los valores no son reales. ' +
        'Porcentaje de cumplimiento por provincia en 2025. Solo hay datos de Azuay, 50,0 %. ' +
        'Sin datos en 3 de las 4 zonas del mapa.',
    );
    expect(opciones_simuladas.tooltip.formatter({ name: '01', data: dato })).toContain(
      '<br/>Datos simulados',
    );
  });

  it('lo dice cuando ninguna provincia tiene el estado determinado', () => {
    const sin_estado = unir([fila_territorio('01', 'x', 0, 0, 3)], MAPA);
    // f es el primer parámetro del filtro de regiones
    expect(descripcion_mapa(sin_estado, MAPA, 2025)).toBe(
      'Porcentaje de cumplimiento por provincia en 2025. ' +
        'Ninguna provincia tiene todavía el estado determinado. Sin datos en 4 de las 4 zonas del mapa.',
    );
  });
});
