import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  MAPA_PRUEBA,
  RESUMEN_PRUEBA,
  TERRITORIO_PRUEBA,
  preparar_echarts,
} from '../../../testing/datos';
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

  function responder_resumen(respuesta: readonly ResumenTipo[] | 'error'): void {
    TestBed.tick();
    control.expectOne('/api/periodos').flush([]);
    const peticion = control.expectOne((r) => r.url === '/api/cumplimiento/resumen');
    if (respuesta === 'error') {
      peticion.flush({}, { status: 500, statusText: 'Error' });
    } else {
      peticion.flush(respuesta);
    }
  }

  // el mapa se pide recién cuando se sabe qué año mostrar, una vuelta después del resumen
  async function peticiones_mapa() {
    TestBed.tick();
    await new Promise((listo) => setTimeout(listo));
    TestBed.tick();
    return {
      territorio: control.match((r) => r.url === '/api/cumplimiento/territorio'),
      mapa: control.match('/mapas/provincias.json'),
    };
  }

  async function responder_mapa(): Promise<void> {
    const { territorio, mapa } = await peticiones_mapa();
    mapa.forEach((p) => p.flush(MAPA_PRUEBA));
    territorio.forEach((p) => p.flush(TERRITORIO_PRUEBA));
    await fixture.whenStable();
  }

  async function responder(respuesta: readonly ResumenTipo[] | 'error'): Promise<void> {
    responder_resumen(respuesta);
    await responder_mapa();
  }

  const cifras = () =>
    Array.from(el.querySelectorAll('.cifra__valor')).map((c) => c.textContent?.trim());
  const graficos = () => Array.from(el.querySelectorAll('app-grafico'));

  it('sin año elegido muestra el último período', async () => {
    await responder(RESUMEN_PRUEBA);

    expect(el.querySelector('.cifras__titulo')?.textContent).toContain('Período 2025');
    expect(el.textContent).toContain('Se muestra el último período publicado.');
    expect(cifras()).toEqual(['84,3 %', '150', '118', '22', '10']);
    expect(graficos()[0].querySelector('h2')?.textContent).toBe('Cumplimiento por tipo de sujeto');
    expect(graficos()[0].querySelectorAll('tbody tr')).toHaveLength(2);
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

  it('muestra el mapa por provincia con los mismos filtros', async () => {
    const filtros = TestBed.inject(EstadoFiltros);
    filtros.anio.set(2024);
    filtros.tipo_sujeto.set('GAD');

    responder_resumen(RESUMEN_PRUEBA);
    const { territorio, mapa } = await peticiones_mapa();
    expect(territorio).toHaveLength(1);
    expect(territorio[0].request.params.get('nivel')).toBe('PROVINCIA');
    expect(territorio[0].request.params.get('anio')).toBe('2024');
    expect(territorio[0].request.params.get('tipo_sujeto')).toBe('GAD');
    mapa.forEach((p) => p.flush(MAPA_PRUEBA));
    territorio[0].flush(TERRITORIO_PRUEBA);
    await fixture.whenStable();

    const grafico_mapa = graficos()[1];
    expect(grafico_mapa.querySelector('h2')?.textContent).toBe('Cumplimiento por provincia');
    expect(grafico_mapa.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(grafico_mapa.textContent).toContain('Más alto: Azuay, 80,0 %');
  });

  it('si falla el mapa avisa sin ocultar los indicadores', async () => {
    responder_resumen(RESUMEN_PRUEBA);
    const { territorio, mapa } = await peticiones_mapa();
    mapa.forEach((p) => p.flush(MAPA_PRUEBA));
    territorio.forEach((p) => p.flush({}, { status: 500, statusText: 'Error' }));
    await fixture.whenStable();

    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar el mapa.');
    expect(cifras()[0]).toBe('84,3 %');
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
    await responder_mapa();

    expect(cifras()[0]).toBe('84,3 %');
  });
});
