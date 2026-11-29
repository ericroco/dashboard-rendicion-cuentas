import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';

import { BarraFiltros } from '../../compartido/barra-filtros/barra-filtros';
import { Estado } from '../../compartido/estado/estado';
import { Api } from '../../core/api';
import { guardar_archivo, nombre_descarga } from '../../core/descarga';
import { EstadoFiltros } from '../../core/estado-filtros';
import { CLASES_SUJETO, tipo_corto } from '../../core/etiquetas';
import { FormatoDescarga } from '../../core/modelos';

export const POR_PAGINA = 25;
const FORMATOS: readonly FormatoDescarga[] = ['csv', 'json', 'xlsx'];

@Component({
  selector: 'app-instituciones',
  imports: [BarraFiltros, Estado, MatButtonModule, MatTableModule],
  templateUrl: './instituciones.html',
  styleUrl: './instituciones.scss',
})
export class Instituciones {
  private api = inject(Api);
  private filtros = inject(EstadoFiltros);

  // al cambiar un filtro se vuelve a la primera página
  protected pagina = linkedSignal({ source: this.filtros.actuales, computation: () => 0 });

  protected datos = rxResource({
    params: () => ({ filtros: this.filtros.actuales(), pagina: this.pagina() }),
    stream: ({ params }) => this.api.cumplimiento(params.filtros, params.pagina, POR_PAGINA),
  });

  protected filas = computed(() => (this.datos.hasValue() ? this.datos.value().filas : []));
  protected hay_mas = computed(() => this.datos.hasValue() && this.datos.value().hay_mas);
  protected desde = computed(() => this.pagina() * POR_PAGINA + 1);
  protected hasta = computed(() => this.pagina() * POR_PAGINA + this.filas().length);

  protected readonly columnas = ['anio', 'sujeto', 'tipo', 'clase', 'informe', 'estado'];
  protected readonly formatos = FORMATOS;
  protected readonly tipo_corto = tipo_corto;
  protected readonly clases = CLASES_SUJETO;

  protected descargando = signal<FormatoDescarga | null>(null);
  protected aviso_descarga = signal('');

  protected anterior(): void {
    this.pagina.update((p) => Math.max(0, p - 1));
  }

  protected siguiente(): void {
    this.pagina.update((p) => p + 1);
  }

  protected descargar(formato: FormatoDescarga): void {
    const filtros = this.filtros.actuales();
    this.descargando.set(formato);
    this.aviso_descarga.set('');

    this.api.descargar(formato, filtros).subscribe({
      next: (archivo) => {
        guardar_archivo(archivo, nombre_descarga(formato, filtros));
        this.descargando.set(null);
        this.aviso_descarga.set(`Descarga en ${formato.toUpperCase()} lista.`);
      },
      error: () => {
        this.descargando.set(null);
        this.aviso_descarga.set('No se pudo descargar el archivo. Intente de nuevo.');
      },
    });
  }
}
