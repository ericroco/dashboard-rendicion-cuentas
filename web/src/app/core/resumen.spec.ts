import { RESUMEN_PRUEBA, fila_resumen } from '../../testing/datos';
import { anios, cambio_total, filtrar, sumar, ultimo_anio } from './resumen';

describe('resumen', () => {
  it('suma los tipos y calcula el % solo con los determinados', () => {
    const totales = sumar(filtrar(RESUMEN_PRUEBA, 2025, null));

    expect(totales).toEqual({
      total: 150,
      cumplido: 118,
      incumplido: 22,
      sin_determinar: 10,
      pct_cumplimiento: 84.29,
    });
  });

  it('sin sujetos determinados el % queda vacío', () => {
    expect(sumar([fila_resumen(2025, 'GAD', 0, 0, 5)]).pct_cumplimiento).toBeNull();
    expect(sumar([]).total).toBe(0);
  });

  it('filtra por año y por tipo', () => {
    expect(filtrar(RESUMEN_PRUEBA, 2024, 'GAD')).toEqual([RESUMEN_PRUEBA[0]]);
    expect(filtrar(RESUMEN_PRUEBA, null, 'FUNCION_ESTADO')).toHaveLength(2);
    expect(filtrar(RESUMEN_PRUEBA, null, null)).toHaveLength(4);
  });

  it('lista los años en orden y encuentra el último', () => {
    expect(anios(RESUMEN_PRUEBA)).toEqual([2024, 2025]);
    expect(ultimo_anio(RESUMEN_PRUEBA)).toBe(2025);
    expect(ultimo_anio([])).toBeNull();
  });

  it('calcula el cambio entre el primer y el último año', () => {
    expect(cambio_total(RESUMEN_PRUEBA)).toEqual({
      desde: 2024,
      hasta: 2025,
      pct_desde: 70,
      pct_hasta: 84.29,
      diferencia: 14.29,
    });
  });

  it('sin dos años con porcentaje no hay cambio', () => {
    expect(cambio_total(filtrar(RESUMEN_PRUEBA, 2025, null))).toBeNull();
    expect(
      cambio_total([fila_resumen(2024, 'GAD', 0, 0, 3), fila_resumen(2025, 'GAD', 5, 5)]),
    ).toBeNull();
  });
});
