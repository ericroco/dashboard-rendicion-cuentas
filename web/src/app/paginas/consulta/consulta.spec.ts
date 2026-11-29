import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { fila_cumplimiento, responder_catalogos } from '../../../testing/datos';
import { EstadoFiltros } from '../../core/estado-filtros';
import { FilaCumplimiento } from '../../core/modelos';
import { Consulta } from './consulta';

describe('Consulta', () => {
  let fixture: ComponentFixture<Consulta>;
  let control: HttpTestingController;
  let el: HTMLElement;
  const crear_original = URL.createObjectURL;
  const revocar_original = URL.revokeObjectURL;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Consulta],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Consulta);
    control = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
    TestBed.tick();
    responder_catalogos(control);
  });

  afterEach(() => {
    control.verify();
    URL.createObjectURL = crear_original;
    URL.revokeObjectURL = revocar_original;
    vi.restoreAllMocks();
  });

  const filas = (n: number) =>
    Array.from({ length: n }, (_, i) => fila_cumplimiento(`Sujeto ${i + 1}`));
  const boton = (texto: string) =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === texto);
  const estado_paginas = () => el.querySelector('.paginacion__estado')?.textContent?.trim();

  async function responder_lista(respuesta: FilaCumplimiento[] | 'error'): Promise<TestRequest> {
    TestBed.tick();
    const peticion = control.expectOne((r) => r.url === '/api/cumplimiento');
    if (respuesta === 'error') {
      peticion.flush({}, { status: 500, statusText: 'Error' });
    } else {
      peticion.flush(respuesta);
    }
    await fixture.whenStable();
    return peticion;
  }

  it('lista los sujetos con su estado', async () => {
    await responder_lista(filas(2));
    const renglones = el.querySelectorAll('tr.mat-mdc-row');

    expect(renglones).toHaveLength(2);
    expect(renglones[0].textContent).toContain('Sujeto 1');
    expect(renglones[0].textContent).toContain('Sin territorio');
    expect(renglones[0].textContent).toContain('Cumplido');
    expect(renglones[0].textContent).toContain('Cumplido');
    expect(el.querySelector('.paginacion')).toBeNull();
  });

  it('pagina y vuelve a la primera página al cambiar un filtro', async () => {
    const primera = await responder_lista(filas(26));
    expect(primera.request.params.get('limite')).toBe('26');
    expect(estado_paginas()).toBe('Filas 1 a 25');

    boton('Siguiente')?.click();
    const segunda = await responder_lista(filas(3));
    expect(segunda.request.params.get('desde')).toBe('25');
    expect(estado_paginas()).toBe('Filas 26 a 28');

    TestBed.inject(EstadoFiltros).tipo_sujeto.set('GAD');
    const filtrada = await responder_lista(filas(1));
    expect(filtrada.request.params.get('desde')).toBe('0');
    expect(filtrada.request.params.get('tipo_sujeto')).toBe('GAD');
  });

  it('avisa si no hay sujetos o si falla la carga', async () => {
    await responder_lista([]);
    expect(el.textContent).toContain('No hay sujetos obligados para esta consulta.');

    TestBed.inject(EstadoFiltros).anio.set(2025);
    await responder_lista('error');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudo cargar la lista de sujetos obligados.',
    );
  });

  it('descarga el archivo con los filtros actuales', async () => {
    await responder_lista(filas(1));
    URL.createObjectURL = vi.fn(() => 'blob:prueba');
    URL.revokeObjectURL = vi.fn();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    boton('CSV')?.click();
    const peticion = control.expectOne((r) => r.url === '/api/descargas/cumplimiento');
    expect(peticion.request.params.get('formato')).toBe('csv');
    peticion.flush(new Blob(['a']));
    await fixture.whenStable();

    expect(clic).toHaveBeenCalled();
    expect(el.querySelector('.descargas__aviso')?.textContent).toBe('Descarga en CSV lista.');
  });

  it('avisa si la descarga falla', async () => {
    await responder_lista(filas(1));

    boton('XLSX')?.click();
    control
      .expectOne((r) => r.url === '/api/descargas/cumplimiento')
      .flush(new Blob(['x']), { status: 500, statusText: 'Error' });
    await fixture.whenStable();

    expect(el.querySelector('.descargas__aviso')?.textContent).toBe(
      'No se pudo descargar el archivo. Intente de nuevo.',
    );
  });
});
