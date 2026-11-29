import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RESUMEN_PRUEBA, preparar_echarts, responder_catalogos } from '../../../testing/datos';
import { ResumenTipo } from '../../core/modelos';
import { filtrar } from '../../core/resumen';
import { Comparativo } from './comparativo';

describe('Comparativo', () => {
  let fixture: ComponentFixture<Comparativo>;
  let control: HttpTestingController;
  let el: HTMLElement;

  beforeAll(() => preparar_echarts());

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Comparativo],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Comparativo);
    control = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
  });

  afterEach(() => control.verify());

  async function responder(respuesta: readonly ResumenTipo[] | 'error'): Promise<void> {
    TestBed.tick();
    responder_catalogos(control);
    const peticion = control.expectOne((r) => r.url === '/api/cumplimiento/resumen');
    if (respuesta === 'error') {
      peticion.flush({}, { status: 500, statusText: 'Error' });
    } else {
      peticion.flush(respuesta);
    }
    await fixture.whenStable();
  }

  it('resume el cambio entre el primer y el último año', async () => {
    await responder(RESUMEN_PRUEBA);
    const titular = el.querySelector('.titular')?.textContent?.replace(/\s+/g, ' ').trim();

    expect(titular).toBe(
      'Entre 2024 y 2025 el cumplimiento pasó de 70,0 % a 84,3 % (+14,3 puntos).',
    );
    expect(el.querySelector('app-grafico h2')?.textContent).toBe(
      'Evolución del cumplimiento por tipo de sujeto',
    );
  });

  it('solo ofrece el filtro de tipo', async () => {
    await responder(RESUMEN_PRUEBA);

    expect(el.querySelector('.filtros__periodo')).toBeNull();
    expect(el.querySelector('.filtros__tipo')).not.toBeNull();
  });

  it('con un solo año no hay titular de cambio', async () => {
    await responder(filtrar(RESUMEN_PRUEBA, 2025, null));

    expect(el.querySelector('.titular')).toBeNull();
    expect(el.querySelector('app-grafico')).not.toBeNull();
  });

  it('avisa si falla la carga', async () => {
    await responder('error');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudo cargar el comparativo.',
    );
  });
});
