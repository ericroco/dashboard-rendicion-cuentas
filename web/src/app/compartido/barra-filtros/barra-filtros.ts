import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import { Api } from '../../core/api';
import { EstadoFiltros } from '../../core/estado-filtros';
import { TIPOS_SUJETO } from '../../core/etiquetas';
import { Periodo } from '../../core/modelos';

@Component({
  selector: 'app-barra-filtros',
  imports: [MatFormFieldModule, MatSelectModule],
  templateUrl: './barra-filtros.html',
  styleUrl: './barra-filtros.scss',
})
export class BarraFiltros {
  private api = inject(Api);
  protected estado = inject(EstadoFiltros);
  protected tipos = TIPOS_SUJETO;

  // el comparativo muestra todos los años y no usa este filtro
  readonly con_periodo = input(true);

  // null mientras carga
  protected periodos = signal<Periodo[] | null>(null);
  protected error = signal(false);
  protected sin_periodos = computed(() => this.periodos()?.length === 0);

  constructor() {
    this.api
      .periodos()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (lista) => this.periodos.set(lista),
        error: () => this.error.set(true),
      });
  }
}
