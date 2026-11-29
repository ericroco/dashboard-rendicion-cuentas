import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { MAPA_PRUEBA } from '../../../testing/datos';
import { echarts } from './echarts';
import { MapaCargado, Mapas } from './mapas';

describe('Mapas', () => {
  let mapas: Mapas;
  let control: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    mapas = TestBed.inject(Mapas);
    control = TestBed.inject(HttpTestingController);
  });

  afterEach(() => control.verify());

  it('descarga cada mapa una sola vez y lo registra en ECharts', () => {
    const recibidos: MapaCargado[] = [];

    mapas.cargar({ nivel: 'PROVINCIA' }).subscribe((m) => recibidos.push(m));
    mapas.cargar({ nivel: 'PROVINCIA' }).subscribe((m) => recibidos.push(m));
    control.expectOne('/mapas/provincias.json').flush(MAPA_PRUEBA);

    expect(recibidos).toHaveLength(2);
    expect(recibidos[0].id).toBe('ecuador-provincias');
    expect(recibidos[0].regiones).toEqual([
      { codigo: '01', nombre: 'Azuay' },
      { codigo: '02', nombre: 'Bolívar' },
      { codigo: '03', nombre: 'Cañar' },
      { codigo: '04', nombre: 'Carchi' },
    ]);
    expect(echarts.getMap('ecuador-provincias')).toBeTruthy();
  });

  it('si la descarga falla se puede volver a pedir', () => {
    let error: unknown;
    mapas.cargar({ nivel: 'PROVINCIA' }).subscribe({ error: (e: unknown) => (error = e) });
    control
      .expectOne('/mapas/provincias.json')
      .flush({}, { status: 404, statusText: 'No encontrado' });

    let cargado: MapaCargado | undefined;
    mapas.cargar({ nivel: 'PROVINCIA' }).subscribe((m) => (cargado = m));
    control.expectOne('/mapas/provincias.json').flush(MAPA_PRUEBA);

    expect(error).toBeTruthy();
    expect(cargado?.regiones).toHaveLength(4);
  });
});
