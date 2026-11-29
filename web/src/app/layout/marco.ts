import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, filter, of, skip } from 'rxjs';

import { Catalogos } from '../core/catalogos';
import { Sesion } from '../core/sesion';

interface Seccion {
  ruta: string;
  nombre: string;
}

const SECCIONES: readonly Seccion[] = [
  { ruta: '/', nombre: 'Inicio' },
  { ruta: '/consulta', nombre: 'Consulta' },
  { ruta: '/comparativo', nombre: 'Comparativo entre años' },
];

@Component({
  selector: 'app-marco',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule],
  templateUrl: './marco.html',
  styleUrl: './marco.scss',
})
export class Marco {
  protected sesion = inject(Sesion);
  private router = inject(Router);
  protected secciones = SECCIONES;
  // el aviso se ve en todas las páginas mientras los datos sean simulados
  protected simulado = toSignal(inject(Catalogos).simulado.pipe(catchError(() => of(false))), {
    initialValue: false,
  });
  private contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  constructor() {
    // al cambiar de página el foco pasa al contenido (lectores de pantalla)
    this.router.events
      .pipe(
        filter((evento) => evento instanceof NavigationEnd),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.enfocar_contenido());
  }

  protected saltar(evento: Event): void {
    evento.preventDefault();
    this.enfocar_contenido();
  }

  protected salir(): void {
    this.sesion.cerrar();
    this.router.navigate(['/login']);
  }

  private enfocar_contenido(): void {
    this.contenido().nativeElement.focus();
  }
}
