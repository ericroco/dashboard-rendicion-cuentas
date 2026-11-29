import { Injectable, computed, signal } from '@angular/core';

import { Filtros, TipoSujeto } from './modelos';

// filtros compartidos entre páginas
@Injectable({ providedIn: 'root' })
export class EstadoFiltros {
  readonly anio = signal<number | null>(null);
  readonly tipo_sujeto = signal<TipoSujeto | null>(null);

  readonly actuales = computed<Filtros>(() => ({
    anio: this.anio(),
    tipo_sujeto: this.tipo_sujeto(),
  }));
}
