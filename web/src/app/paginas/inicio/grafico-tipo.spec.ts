import { RESUMEN_PRUEBA } from '../../../testing/datos';
import { filtrar } from '../../core/resumen';
import { descripcion_por_tipo, opciones_por_tipo, tabla_por_tipo } from './grafico-tipo';

interface Barras {
  yAxis: { data: string[] };
  series: {
    data: (number | null)[];
    label: { formatter: (p: { value: number | null }) => string };
  }[];
  tooltip: { formatter: (p: { name: string; value: number | null }) => string };
}

describe('gráfico por tipo de sujeto', () => {
  const filas_2025 = filtrar(RESUMEN_PRUEBA, 2025, null);
  const opciones = opciones_por_tipo(filas_2025) as unknown as Barras;

  it('ordena los tipos siempre igual y usa el % de cada uno', () => {
    expect(opciones.yAxis.data).toEqual(['GAD', 'Función del Estado']);
    expect(opciones.series[0].data).toEqual([77.78, 96]);
  });

  it('etiquetas y tooltip en español', () => {
    expect(opciones.series[0].label.formatter({ value: 77.78 })).toBe('77,8 %');
    expect(opciones.tooltip.formatter({ name: 'GAD', value: null })).toBe('GAD: Sin datos');
  });

  it('arma la tabla equivalente', () => {
    expect(tabla_por_tipo(filas_2025)).toEqual({
      columnas: [
        'Tipo de sujeto',
        'Cumplimiento',
        'Cumplidos',
        'Incumplidos',
        'Sin determinar',
        'Total',
      ],
      filas: [
        ['GAD', '77,8 %', '70', '20', '10', '100'],
        ['Función del Estado', '96,0 %', '48', '2', '0', '50'],
      ],
    });
  });

  it('describe el gráfico para lectores de pantalla', () => {
    expect(descripcion_por_tipo(filas_2025, 2025)).toBe(
      'Porcentaje de cumplimiento por tipo de sujeto en 2025: GAD, 77,8 %; Función del Estado, 96,0 %.',
    );
  });
});
