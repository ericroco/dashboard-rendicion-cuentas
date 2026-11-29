import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { token_vigente } from '../../testing/tokens';
import { CLAVE_TOKEN, URL_LOGIN } from './sesion';
import { token_interceptor } from './token.interceptor';

describe('token_interceptor', () => {
  let http: HttpClient;
  let control: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([token_interceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    control = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => control.verify());

  it('agrega el token a las peticiones de la API', () => {
    const token = token_vigente();
    sessionStorage.setItem(CLAVE_TOKEN, token);

    http.get('/api/sujetos').subscribe();

    const cabecera = control.expectOne('/api/sujetos').request.headers.get('Authorization');
    expect(cabecera).toBe(`Bearer ${token}`);
  });

  it('no manda el token fuera de la API', () => {
    sessionStorage.setItem(CLAVE_TOKEN, token_vigente());

    http.get('/media/logo.svg').subscribe();

    expect(control.expectOne('/media/logo.svg').request.headers.has('Authorization')).toBe(false);
  });

  it('sin sesión no manda cabecera', () => {
    http.get('/api/periodos').subscribe();
    expect(control.expectOne('/api/periodos').request.headers.has('Authorization')).toBe(false);
  });

  it('con 401 cierra la sesión y vuelve al login', () => {
    sessionStorage.setItem(CLAVE_TOKEN, token_vigente());
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get('/api/sujetos').subscribe({ error: () => undefined });
    control.expectOne('/api/sujetos').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { volver: '/' } });
  });

  it('un 401 del propio login no redirige', () => {
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.post(URL_LOGIN, {}).subscribe({ error: () => undefined });
    control.expectOne(URL_LOGIN).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(navegar).not.toHaveBeenCalled();
  });
});
