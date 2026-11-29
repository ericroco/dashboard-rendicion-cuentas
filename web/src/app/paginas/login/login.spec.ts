import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { token_vigente } from '../../../testing/tokens';
import { URL_LOGIN } from '../../core/sesion';
import { Login, destino_seguro } from './login';

describe('destino_seguro', () => {
  it.each([
    [null, '/'],
    ['/instituciones', '/instituciones'],
    ['/instituciones?anio=2025', '/instituciones?anio=2025'],
    ['//otro.sitio', '/'],
    ['https://otro.sitio', '/'],
    ['/login?volver=%2F', '/'],
  ])('%s va a %s', (volver, esperado) => {
    expect(destino_seguro(volver)).toBe(esperado);
  });
});

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let control: HttpTestingController;
  let router: Router;
  let el: HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    control = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    control
      .match('/mapas/provincias.json')
      .forEach((p) => p.flush({ type: 'FeatureCollection', features: [] }));
    control.verify();
  });

  function escribir(selector: string, valor: string): void {
    const campo = el.querySelector<HTMLInputElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  function enviar(usuario = '', password = ''): void {
    escribir('input[autocomplete="username"]', usuario);
    escribir('input[type="password"]', password);
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
  }

  it('no llama a la API si faltan datos', async () => {
    enviar();
    await fixture.whenStable();

    control.expectNone(URL_LOGIN);
    expect(el.textContent).toContain('Ingrese su usuario.');
    expect(el.textContent).toContain('Ingrese su contraseña.');
  });

  it('muestra el error si la contraseña es incorrecta', async () => {
    enviar('eri', 'mala');
    control.expectOne(URL_LOGIN).flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(el.querySelector('.ingreso__error')?.textContent).toContain(
      'Usuario o contraseña incorrectos.',
    );
  });

  it('avisa si no hay conexión con la API', async () => {
    enviar('eri', 'clave');
    control.expectOne(URL_LOGIN).error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(el.querySelector('.ingreso__error')?.textContent).toContain('No hay conexión');
  });

  it('entra con el usuario sin espacios y va al inicio', () => {
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    enviar(' eri ', 'buena');
    const peticion = control.expectOne(URL_LOGIN);
    peticion.flush({ access_token: token_vigente('eri') });

    expect(peticion.request.body).toEqual({ usuario: 'eri', password: 'buena' });
    expect(navegar).toHaveBeenCalledWith('/');
  });
});
