import { Component, computed, input } from '@angular/core';

import { ESTADOS } from '../../core/etiquetas';
import { EstadoCumplimiento } from '../../core/modelos';

// el estado nunca se comunica solo con color: va ícono + texto
@Component({
  selector: 'app-estado',
  template: `
    <span class="estado" [class]="'estado estado--' + estado().toLowerCase()">
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
        <circle cx="8" cy="8" r="8" />
        @switch (estado()) {
          @case ('CUMPLIDO') {
            <path d="M4.6 8.3l2.2 2.2 4.6-4.8" />
          }
          @case ('INCUMPLIDO') {
            <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" />
          }
          @default {
            <path d="M5 8h6" />
          }
        }
      </svg>
      {{ etiqueta() }}
    </span>
  `,
  styles: `
    .estado {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      white-space: nowrap;
    }
    svg {
      flex: none;
    }
    path {
      fill: none;
      stroke: #fff;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .estado--cumplido circle {
      fill: #0aac23;
    }
    .estado--incumplido circle {
      fill: #dc3c3d;
    }
    .estado--sin_determinar circle {
      fill: #666666;
    }
  `,
})
export class Estado {
  readonly estado = input.required<EstadoCumplimiento>();
  protected readonly etiqueta = computed(() => ESTADOS[this.estado()]);
}
