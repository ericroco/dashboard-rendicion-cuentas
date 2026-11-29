import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { token_falso, token_vencido, token_vigente } from '../../testing/tokens';
import { CLAVE_TOKEN, Sesion, URL_LOGIN, leer_token } from './sesion';

describe('leer_token', () => {
  it('lee sub, rol y exp, también con tildes', () => {
    const token = token_falso({ sub: 'josé', rol: 'admin', exp: 2_000_000_000 });
    expect(leer_token(token)).toEqual({ sub: 'josé', rol: 'admin', exp: 2_000_000_000 });
  });

  it('devuelve null si el token no sirve', () => {
    expect(leer_token(null)).toBeNull();
    expect(leer_token('abc')).toBeNull();
    expect(leer_token('a.%%%.c')).toBeNull();
    expect(leer_token(token_falso({ rol: 'admin' }))).toBeNull();
  });
});

describe('Sesion', () => {
  let control: HttpTestingController;
  const crear = () => TestBed.inject(Sesion);

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    control = TestBed.inject(HttpTestingController);
  });

  afterEach(() => control.verify());

  it('guarda el token al iniciar sesión', () => {
    const sesion = crear();
    const token = token_vigente('eri');

    sesion.iniciar('eri', 'clave').subscribe();
    const peticion = control.expectOne(URL_LOGIN);
    peticion.flush({ access_token: token, token_type: 'bearer' });

    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ usuario: 'eri', password: 'clave' });
    expect(sesion.activa()).toBe(true);
    expect(sesion.usuario()).toBe('eri');
    expect(sesion.token_actual()).toBe(token);
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBe(token);
  });

  it('rechaza un token que no se puede leer', () => {
    const sesion = crear();
    let error: unknown;

    sesion.iniciar('eri', 'clave').subscribe({ error: (e: unknown) => (error = e) });
    control.expectOne(URL_LOGIN).flush({ access_token: 'basura' });

    expect(error).toBeInstanceOf(Error);
    expect(sesion.activa()).toBe(false);
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
  });

  it('recupera la sesión guardada en la pestaña', () => {
    sessionStorage.setItem(CLAVE_TOKEN, token_vigente('eri'));
    expect(crear().activa()).toBe(true);
  });

  it('un token vencido no cuenta como sesión', () => {
    sessionStorage.setItem(CLAVE_TOKEN, token_vencido());
    const sesion = crear();

    expect(sesion.activa()).toBe(false);
    expect(sesion.token_actual()).toBeNull();
  });

  it('cerrar borra el token', () => {
    sessionStorage.setItem(CLAVE_TOKEN, token_vigente());
    const sesion = crear();

    sesion.cerrar();

    expect(sesion.activa()).toBe(false);
    expect(sesion.usuario()).toBeNull();
    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
  });
});
