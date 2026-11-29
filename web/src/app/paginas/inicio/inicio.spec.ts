import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RESUMEN_PRUEBA, preparar_echarts } from '../../../testing/datos';
import { EstadoFiltros } from '../../core/estado-filtros';
import { ResumenTipo } from '../../core/modelos';
import { Inicio } from './inicio';

describe('Inicio', () => {
  let fixture: ComponentFixture<Inicio>;
  let control: HttpTestingController;
  let el: HTMLElement;

  beforeAll(() => preparar_echarts());

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Inicio],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Inicio);
    control = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
  });

  afterEach(() => control.verify());

  async function responder(respuesta: readonly ResumenTipo[] | 'error'): Promise<void> {
    TestBed.tick();
    control.expectOne('/api/periodos').flush([]);
    const peticion = control.expectOne((r) => r.url === '/api/cumplimiento/resumen');
    if (respuesta === 'error') {
      peticion.flush({}, { status: 500, statusText: 'Error' });
    } else {
      peticion.flush(respuesta);
    }
    await fixture.whenStable();
  }

  const cifras = () =>
    Array.from(el.querySelectorAll('.cifra__valor')).map((c) => c.textContent?.trim());

  it('sin año elegido muestra el último período', async () => {
    await responder(RESUMEN_PRUEBA);

    expect(el.querySelector('.cifras__titulo')?.textContent).toContain('Período 2025');
    expect(el.textContent).toContain('Se muestra el último período publicado.');
    expect(cifras()).toEqual(['84,3 %', '150', '118', '22', '10']);
    expect(el.querySelector('app-grafico h2')?.textContent).toBe('Cumplimiento por tipo de sujeto');
    expect(el.querySelectorAll('app-grafico tbody tr')).toHaveLength(2);
  });

  it('aplica el año y el tipo elegidos', async () => {
    const filtros = TestBed.inject(EstadoFiltros);
    filtros.anio.set(2024);
    filtros.tipo_sujeto.set('GAD');

    await responder(RESUMEN_PRUEBA);

    expect(cifras()).toEqual(['60,0 %', '100', '60', '40', '0']);
    expect(el.querySelector('.cifras__titulo')?.textContent).toContain(
      'Gobiernos Autónomos Descentralizados',
    );
    expect(el.textContent).not.toContain('último período');
  });

  it('avisa si no hay datos', async () => {
    await responder([]);
    expect(el.textContent).toContain('No hay datos publicados para este filtro.');
  });

  it('avisa si falla la carga y deja reintentar', async () => {
    await responder('error');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudieron cargar los indicadores.',
    );

    Array.from(el.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Reintentar'))
      ?.click();
    TestBed.tick();
    control.expectOne((r) => r.url === '/api/cumplimiento/resumen').flush(RESUMEN_PRUEBA);
    await fixture.whenStable();

    expect(cifras()[0]).toBe('84,3 %');
  });
});
