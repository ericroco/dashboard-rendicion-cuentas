import { Routes } from '@angular/router';

import { requiere_sesion } from './core/requiere-sesion';
import { Marco } from './layout/marco';

const SITIO = 'Rendición de Cuentas';

export const routes: Routes = [
  {
    path: 'login',
    title: `Ingresar | ${SITIO}`,
    loadComponent: () => import('./paginas/login/login').then((m) => m.Login),
  },
  {
    path: '',
    component: Marco,
    canActivateChild: [requiere_sesion],
    children: [
      {
        path: '',
        title: `Inicio | ${SITIO}`,
        loadComponent: () => import('./paginas/inicio/inicio').then((m) => m.Inicio),
      },
      {
        path: 'comparativo',
        title: `Comparativo | ${SITIO}`,
        loadComponent: () => import('./paginas/comparativo/comparativo').then((m) => m.Comparativo),
      },
      {
        path: 'instituciones',
        title: `Instituciones | ${SITIO}`,
        loadComponent: () =>
          import('./paginas/instituciones/instituciones').then((m) => m.Instituciones),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
