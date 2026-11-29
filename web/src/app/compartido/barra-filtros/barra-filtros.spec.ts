import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { responder_catalogos } from '../../../testing/datos';

import { EstadoFiltros } from '../../core/estado-filtros';
import { BarraFiltros } from './barra-filtros';

describe('BarraFiltros', () => {
  let fixture: ComponentFixture<BarraFiltros>;
  let control: HttpTestingController;
  let loader: HarnessLoader;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BarraFiltros],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(BarraFiltros);
    control = TestBed.inject(HttpTestingController);
    loader = TestbedHarnessEnvironment.loader(fixture);
    el = fixture.nativeElement;
  });

  afterEach(() => control.verify());

  const selector = (clase: string) => loader.getHarness(MatSelectHarness.with({ ancestor: clase }));

  it('lista los períodos publicados', async () => {
    TestBed.tick();
    responder_catalogos(control, [
      { anio: 2024, etiqueta: '2024' },
      { anio: 2025, etiqueta: '2025' },
    ]);
    const periodo = await selector('.filtros__periodo');

    await periodo.open();
    const opciones = await periodo.getOptions();
    const textos = await Promise.all(opciones.map((opcion) => opcion.getText()));

    expect(textos).toEqual(['Todos los períodos', '2024', '2025']);
  });

  it('avisa cuando no hay períodos publicados', async () => {
    TestBed.tick();
    responder_catalogos(control);
    await fixture.whenStable();

    expect(el.textContent).toContain('Aún no hay períodos publicados');
  });

  it('muestra un error si no cargan los períodos', async () => {
    TestBed.tick();
    control.expectOne('/api/periodos').flush({}, { status: 500, statusText: 'Error' });
    responder_catalogos(control, null);
    await fixture.whenStable();

    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudieron cargar las opciones de los filtros',
    );
  });

  it('elegir un tipo cambia el filtro y "Todos" lo limpia', async () => {
    TestBed.tick();
    responder_catalogos(control);
    const estado = TestBed.inject(EstadoFiltros);
    const tipo = await selector('.filtros__tipo');

    await tipo.open();
    await tipo.clickOptions({ text: 'Educación Superior' });
    expect(estado.tipo_sujeto()).toBe('EDUCACION_SUPERIOR');

    await tipo.open();
    await tipo.clickOptions({ text: 'Todos los tipos' });
    expect(estado.tipo_sujeto()).toBeNull();
  });

  it('puede ocultar el filtro de período', async () => {
    fixture.componentRef.setInput('con_periodo', false);
    TestBed.tick();
    responder_catalogos(control);
    await fixture.whenStable();

    expect(el.querySelector('.filtros__periodo')).toBeNull();
    expect(el.querySelector('.filtros__tipo')).not.toBeNull();
  });
});
