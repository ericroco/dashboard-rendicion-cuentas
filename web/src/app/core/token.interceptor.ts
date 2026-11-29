import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { Sesion, URL_LOGIN } from './sesion';

export const token_interceptor: HttpInterceptorFn = (peticion, siguiente) => {
  if (!peticion.url.startsWith('/api/')) {
    return siguiente(peticion);
  }
  const sesion = inject(Sesion);
  const router = inject(Router);
  const token = sesion.token_actual();
  const con_token = token
    ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : peticion;

  return siguiente(con_token).pipe(
    catchError((error: unknown) => {
      // token vencido o rechazado: se vuelve al login
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        peticion.url !== URL_LOGIN
      ) {
        sesion.cerrar();
        router.navigate(['/login'], { queryParams: { volver: router.url } });
      }
      return throwError(() => error);
    }),
  );
};
