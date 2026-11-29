import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Api, armar_params } from './api';
import { FilaCumplimiento, Pagina } from './modelos';

function fila(sujeto: string): FilaCumplimiento {
  return {
    anio: 2025,
    sujeto,
    clase_sujeto: 'INSTITUCION',
    tipo_sujeto: 'GAD',
    tiene_informe: true,
    estado_cumplimiento: 'SIN_DETERMINAR',
  };
}

describe('armar_params', () => {
  it('omite los filtros vacíos', () => {
    const params = armar_params({ anio: 2025, tipo_sujeto: null, nivel: undefined, texto: '' });

    expect(params.keys()).toEqual(['anio']);
    expect(params.get('anio')).toBe('2025');
  });
});

describe('Api', () => {
  let api: Api;
  let control: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(Api);
    control = TestBed.inject(HttpTestingController);
  });

  afterEach(() => control.verify());

  it('pide una fila de más y avisa si hay otra página', () => {
    let pagina: Pagina<FilaCumplimiento> | undefined;

    api.cumplimiento({ anio: 2025, tipo_sujeto: 'GAD' }, 2, 2).subscribe((p) => (pagina = p));
    const peticion = control.expectOne((r) => r.url === '/api/cumplimiento');
    peticion.flush([fila('a'), fila('b'), fila('c')]);

    expect(peticion.request.params.get('limite')).toBe('3');
    expect(peticion.request.params.get('desde')).toBe('4');
    expect(peticion.request.params.get('anio')).toBe('2025');
    expect(peticion.request.params.get('tipo_sujeto')).toBe('GAD');
    expect(pagina?.filas.map((f) => f.sujeto)).toEqual(['a', 'b']);
    expect(pagina?.hay_mas).toBe(true);
  });

  it('en la última página no hay más', () => {
    let pagina: Pagina<FilaCumplimiento> | undefined;

    api.cumplimiento({ anio: null, tipo_sujeto: null }, 0, 2).subscribe((p) => (pagina = p));
    const peticion = control.expectOne((r) => r.url === '/api/cumplimiento');
    peticion.flush([fila('a')]);

    expect(peticion.request.params.has('anio')).toBe(false);
    expect(pagina).toEqual({ filas: [fila('a')], hay_mas: false });
  });

  it('pagina también los sujetos', () => {
    api.sujetos({ anio: null, tipo_sujeto: 'FUNCION_ESTADO' }, 1, 10).subscribe();
    const peticion = control.expectOne((r) => r.url === '/api/sujetos');
    peticion.flush([]);

    expect(peticion.request.params.get('desde')).toBe('10');
    expect(peticion.request.params.get('tipo_sujeto')).toBe('FUNCION_ESTADO');
  });

  it('consulta períodos, resumen y territorios', () => {
    api.periodos().subscribe();
    api.resumen({ anio: 2024 }).subscribe();
    api.territorios('CANTON').subscribe();

    control.expectOne('/api/periodos').flush([]);
    const resumen = control.expectOne((r) => r.url === '/api/cumplimiento/resumen');
    const territorios = control.expectOne((r) => r.url === '/api/territorios');
    resumen.flush([]);
    territorios.flush([]);

    expect(resumen.request.params.get('anio')).toBe('2024');
    expect(territorios.request.params.get('nivel')).toBe('CANTON');
  });

  it('pide el cumplimiento por territorio con el nivel y los filtros', () => {
    api.por_territorio('PROVINCIA', { anio: 2025, tipo_sujeto: null }).subscribe();
    const peticion = control.expectOne((r) => r.url === '/api/cumplimiento/territorio');
    peticion.flush([]);

    expect(peticion.request.params.get('nivel')).toBe('PROVINCIA');
    expect(peticion.request.params.get('anio')).toBe('2025');
    expect(peticion.request.params.has('tipo_sujeto')).toBe(false);
  });

  it('descarga como archivo con el formato pedido', () => {
    api.descargar('xlsx', { anio: null, tipo_sujeto: 'GAD' }).subscribe();
    const peticion = control.expectOne((r) => r.url === '/api/descargas/cumplimiento');
    peticion.flush(new Blob(['x']));

    expect(peticion.request.responseType).toBe('blob');
    expect(peticion.request.params.get('formato')).toBe('xlsx');
    expect(peticion.request.params.get('tipo_sujeto')).toBe('GAD');
    expect(peticion.request.params.has('anio')).toBe(false);
  });
});
