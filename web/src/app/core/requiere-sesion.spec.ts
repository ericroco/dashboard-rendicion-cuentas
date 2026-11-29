import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';

import { token_vigente } from '../../testing/tokens';
import { requiere_sesion } from './requiere-sesion';
import { CLAVE_TOKEN } from './sesion';

describe('requiere_sesion', () => {
  const ejecutar = (url: string) =>
    TestBed.runInInjectionContext(() =>
      requiere_sesion({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
  });

  it('deja pasar con sesión activa', () => {
    sessionStorage.setItem(CLAVE_TOKEN, token_vigente());
    expect(ejecutar('/')).toBe(true);
  });

  it('manda al login y recuerda la ruta pedida', () => {
    const resultado = ejecutar('/instituciones') as UrlTree;
    const router = TestBed.inject(Router);

    expect(resultado).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(resultado).startsWith('/login')).toBe(true);
    expect(resultado.queryParams).toEqual({ volver: '/instituciones' });
  });
});
