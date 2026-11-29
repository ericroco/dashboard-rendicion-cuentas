import { Injectable, computed, signal } from '@angular/core';

import { Filtros, TipoSujeto } from './modelos';

// filtros compartidos entre páginas; los territorios van por su código del INEC
@Injectable({ providedIn: 'root' })
export class EstadoFiltros {
  readonly anio = signal<number | null>(null);
  readonly tipo_sujeto = signal<TipoSujeto | null>(null);
  readonly subtipo = signal<string | null>(null);
  readonly provincia = signal<string | null>(null);
  readonly canton = signal<string | null>(null);

  readonly actuales = computed<Filtros>(() => ({
    anio: this.anio(),
    tipo_sujeto: this.tipo_sujeto(),
    subtipo: this.subtipo(),
    provincia: this.provincia(),
    canton: this.canton(),
  }));

  // un subtipo solo vale dentro de su tipo, y un cantón dentro de su provincia
  elegir_tipo(tipo: TipoSujeto | null): void {
    this.tipo_sujeto.set(tipo);
    this.subtipo.set(null);
  }

  elegir_provincia(codigo: string | null): void {
    this.provincia.set(codigo);
    this.canton.set(null);
  }

  elegir_canton(codigo: string | null): void {
    if (codigo) {
      this.provincia.set(codigo.slice(0, 2));
    }
    this.canton.set(codigo);
  }
}
