import { HttpClient } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { ColeccionMapa } from '../grafico/mapas';

const ANCHO = 600;

interface Trazo {
  codigo: string;
  d: string;
  opacidad: number;
}

export interface Silueta {
  alto: number;
  trazos: Trazo[];
}

type Anillo = number[][];

// todos los anillos de un Polygon o un MultiPolygon
function anillos(geometria: { type: string; coordinates: unknown }): Anillo[] {
  const c = geometria.coordinates as Anillo[] | Anillo[][];
  return geometria.type === 'Polygon' ? (c as Anillo[]) : (c as Anillo[][]).flat();
}

// proyección simple: Ecuador está sobre la línea equinoccial y casi no se deforma
export function trazar(geo: ColeccionMapa): Silueta {
  const puntos = geo.features.flatMap((f) => anillos(f.geometry).flat());
  const lons = puntos.map((p) => p[0]);
  const lats = puntos.map((p) => p[1]);
  const [x0, x1, y0, y1] = [
    Math.min(...lons),
    Math.max(...lons),
    Math.min(...lats),
    Math.max(...lats),
  ];
  const escala = ANCHO / (x1 - x0);
  const punto = (p: number[]) =>
    `${((p[0] - x0) * escala).toFixed(1)},${((y1 - p[1]) * escala).toFixed(1)}`;

  return {
    alto: Math.ceil((y1 - y0) * escala),
    trazos: geo.features.map((f) => ({
      codigo: f.properties.codigo,
      d: anillos(f.geometry)
        .map((anillo) => `M${anillo.map(punto).join('L')}Z`)
        .join(''),
      // un tono distinto por provincia, fijo según su código
      opacidad: 0.05 + (Number(f.properties.codigo) % 5) * 0.035,
    })),
  };
}

// silueta de las provincias, solo decorativa (los lectores de pantalla la ignoran)
@Component({
  selector: 'app-silueta-ecuador',
  template: `
    @if (silueta(); as s) {
      <svg [attr.viewBox]="'0 0 ' + ancho + ' ' + s.alto" aria-hidden="true" focusable="false">
        @for (t of s.trazos; track t.codigo) {
          <path [attr.d]="t.d" [style.fill-opacity]="t.opacidad" />
        }
      </svg>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
    }
    path {
      fill: #ffffff;
      stroke: rgba(255, 255, 255, 0.45);
      stroke-width: 0.8;
      stroke-linejoin: round;
    }
  `,
})
export class SiluetaEcuador {
  private http = inject(HttpClient);
  protected readonly ancho = ANCHO;
  private geo = toSignal(
    this.http.get<ColeccionMapa>('/mapas/provincias.json').pipe(catchError(() => of(null))),
    { initialValue: null },
  );
  protected silueta = computed(() => {
    const geo = this.geo();
    return geo && geo.features.length ? trazar(geo) : null;
  });
}
