import { RESUMEN_PRUEBA } from '../../../testing/datos';
import { filtrar } from '../../core/resumen';
import { descripcion_evolucion, opciones_evolucion, tabla_evolucion } from './grafico-evolucion';

interface Lineas {
  xAxis: { data: string[] };
  yAxis: { min: number };
  series: { name: string; data: (number | null)[]; itemStyle: { color: string } }[];
  tooltip: { valueFormatter: (v: number | null) => string };
}

const lineas = (filas = RESUMEN_PRUEBA) => opciones_evolucion(filas) as unknown as Lineas;

describe('gráfico de evolución', () => {
  it('una línea por tipo, con los años en el eje', () => {
    const opciones = lineas();

    expect(opciones.xAxis.data).toEqual(['2024', '2025']);
    expect(opciones.series.map((s) => s.name)).toEqual(['GAD', 'Función del Estado']);
    expect(opciones.series[0].data).toEqual([60, 77.78]);
    expect(opciones.series[1].data).toEqual([90, 96]);
  });

  it('al filtrar, el tipo conserva su color', () => {
    const solo = lineas(filtrar(RESUMEN_PRUEBA, null, 'FUNCION_ESTADO'));

    expect(solo.series).toHaveLength(1);
    expect(solo.series[0].itemStyle.color).toBe(lineas().series[1].itemStyle.color);
  });

  it('el eje empieza 10 puntos bajo el mínimo y el tooltip va en español', () => {
    expect(lineas().yAxis.min).toBe(50);
    expect(lineas([]).yAxis.min).toBe(0);
    expect(lineas().tooltip.valueFormatter(null)).toBe('Sin datos');
  });

  it('arma la tabla equivalente con el total por año', () => {
    expect(tabla_evolucion(RESUMEN_PRUEBA)).toEqual({
      columnas: ['Período', 'GAD', 'Función del Estado', 'Total'],
      filas: [
        ['2024', '60,0 %', '90,0 %', '70,0 %'],
        ['2025', '77,8 %', '96,0 %', '84,3 %'],
      ],
    });
  });

  it('describe el gráfico para lectores de pantalla', () => {
    expect(descripcion_evolucion(RESUMEN_PRUEBA)).toBe(
      'Porcentaje de cumplimiento entre 2024 y 2025: ' +
        'GAD, de 60,0 % a 77,8 %; Función del Estado, de 90,0 % a 96,0 %.',
    );
    expect(descripcion_evolucion([])).toBe('No hay datos para comparar.');
  });
});
