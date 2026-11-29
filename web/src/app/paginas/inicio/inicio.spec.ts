import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import {
  MAPA_PRUEBA,
  RESUMEN_PRUEBA,
  TERRITORIO_PRUEBA,
  preparar_echarts,
  responder_catalogos,
} from '../../../testing/datos';
import { Grafico } from '../../compartido/grafico/grafico';
import { ColeccionMapa } from '../../compartido/grafico/mapas';
import { EstadoFiltros } from '../../core/estado-filtros';
import { ResumenSubtipo, ResumenTipo } from '../../core/modelos';
import { Inicio } from './inicio';

const SUBTIPOS_PRUEBA: ResumenSubtipo[] = [
  {
    anio: 2024,
    tipo_sujeto: 'GAD',
    subtipo: 'GAD_MUNICIPAL',
    nombre: 'GAD municipal',
    clase_sujeto: 'INSTITUCION',
    total: 100,
    cumplido: 60,
    incumplido: 40,
    sin_determinar: 0,
    pct_cumplimiento: 60,
  },
];

const CANTONES_AZUAY: ColeccionMapa = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { codigo: '0101', nombre: 'Cuenca', provincia: '01' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
          ],
        ],
      },
    },
  ],
};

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

  function responder_resumen(respuesta: readonly ResumenTipo[] | 'error'): TestRequest {
    TestBed.tick();
    responder_catalogos(control);
    const peticion = control.expectOne((r) => r.url === '/api/cumplimiento/resumen');
    if (respuesta === 'error') {
      peticion.flush({}, { status: 500, statusText: 'Error' });
    } else {
      peticion.flush(respuesta);
    }
    return peticion;
  }

  // el mapa y los subtipos se piden recién cuando se sabe qué año mostrar
  async function responder_mapa(archivo = '/mapas/provincias.json', geo = MAPA_PRUEBA) {
    TestBed.tick();
    await new Promise((listo) => setTimeout(listo));
    TestBed.tick();
    const territorio = control.match((r) => r.url === '/api/cumplimiento/territorio');
    control.match(archivo).forEach((p) => p.flush(geo));
    territorio.forEach((p) => p.flush(TERRITORIO_PRUEBA));
    control
      .match((r) => r.url === '/api/cumplimiento/subtipos')
      .forEach((p) => p.flush(SUBTIPOS_PRUEBA));
    responder_catalogos(control);
    await fixture.whenStable();
    return territorio;
  }

  const texto = (selector: string) => el.querySelector(selector)?.textContent?.replace(/\s+/g, ' ');
  const cifras = () =>
    Array.from(el.querySelectorAll('.cifra dd')).map((c) => c.textContent?.trim());
  const graficos = () => Array.from(el.querySelectorAll('app-grafico'));

  it('resume el último período en una frase y sus cifras', async () => {
    responder_resumen(RESUMEN_PRUEBA);
    await responder_mapa();

    expect(texto('.lectura__ambito')).toBe(
      'Todo el país · Todos los tipos de sujeto · Período 2025',
    );
    expect(texto('.lectura__frase')).toContain('84 de cada 100 sujetos obligados');
    expect(texto('.lectura__nota')).toContain('+14,3 puntos frente a 2024');
    expect(texto('.lectura__nota')).toContain('último período publicado');
    expect(cifras()).toEqual(['150', '118', '22', '10']);
  });

  it('con un tipo elegido compara sus subtipos', async () => {
    const filtros = TestBed.inject(EstadoFiltros);
    filtros.anio.set(2024);
    filtros.elegir_tipo('GAD');

    responder_resumen(RESUMEN_PRUEBA);
    await responder_mapa();

    expect(cifras()).toEqual(['100', '60', '40', '0']);
    expect(texto('.lectura__ambito')).toContain('Gobiernos Autónomos Descentralizados');
    const titulos = graficos().map((g) => g.querySelector('h2')?.textContent);
    expect(titulos).toContain('Cumplimiento por subtipo');
  });

  it('el mapa muestra las provincias y un clic baja a los cantones', async () => {
    TestBed.inject(EstadoFiltros).anio.set(2024);
    responder_resumen(RESUMEN_PRUEBA);
    const [pedido] = await responder_mapa();

    expect(pedido.request.params.get('nivel')).toBe('PROVINCIA');
    expect(pedido.request.params.get('anio')).toBe('2024');
    expect(graficos()[0].querySelector('h2')?.textContent).toBe('Cumplimiento por provincia');
    expect(graficos()[0].querySelectorAll('tbody tr')).toHaveLength(3);

    fixture.debugElement.queryAll(By.directive(Grafico))[0].triggerEventHandler('region', '01');
    TestBed.tick();
    const resumen = control.expectOne((r) => r.url === '/api/cumplimiento/resumen');
    expect(resumen.request.params.get('provincia')).toBe('01');
    resumen.flush(RESUMEN_PRUEBA);
    const [cantones] = await responder_mapa('/mapas/cantones.json', CANTONES_AZUAY);

    expect(cantones.request.params.get('nivel')).toBe('CANTON');
    expect(cantones.request.params.get('provincia')).toBe('01');
    expect(texto('.migas')).toContain('Todo el país');
    expect(texto('.migas')).toContain('Azuay');
  });

  it('si falla el mapa avisa sin ocultar los indicadores', async () => {
    responder_resumen(RESUMEN_PRUEBA);
    TestBed.tick();
    await new Promise((listo) => setTimeout(listo));
    TestBed.tick();
    control.match('/mapas/provincias.json').forEach((p) => p.flush(MAPA_PRUEBA));
    control
      .match((r) => r.url === '/api/cumplimiento/territorio')
      .forEach((p) => p.flush({}, { status: 500, statusText: 'Error' }));
    await fixture.whenStable();

    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar el mapa.');
    expect(cifras()[1]).toBe('118');
  });

  it('avisa si no hay datos', async () => {
    responder_resumen([]);
    await fixture.whenStable();
    expect(el.textContent).toContain('No hay datos publicados para este filtro.');
  });

  it('avisa si falla la carga y deja reintentar', async () => {
    responder_resumen('error');
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudieron cargar los indicadores.',
    );

    Array.from(el.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Reintentar'))
      ?.click();
    TestBed.tick();
    control.expectOne((r) => r.url === '/api/cumplimiento/resumen').flush(RESUMEN_PRUEBA);
    await responder_mapa();

    expect(cifras()[1]).toBe('118');
  });
});
