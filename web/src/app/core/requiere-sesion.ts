import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';

import { Sesion } from './sesion';

export const requiere_sesion: CanActivateChildFn = (_ruta, estado) => {
  if (inject(Sesion).activa()) {
    return true;
  }
  return inject(Router).createUrlTree(['/login'], { queryParams: { volver: estado.url } });
};
