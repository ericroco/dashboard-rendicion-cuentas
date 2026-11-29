import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';

import { BarraFiltros } from '../../compartido/barra-filtros/barra-filtros';
import { Grafico } from '../../compartido/grafico/grafico';
import { Api } from '../../core/api';
import { EstadoFiltros } from '../../core/estado-filtros';
import { formato_pct, formato_puntos } from '../../core/formato';
import { cambio_total, filtrar } from '../../core/resumen';
import { descripcion_evolucion, opciones_evolucion, tabla_evolucion } from './grafico-evolucion';

@Component({
  selector: 'app-comparativo',
  imports: [BarraFiltros, Grafico, MatButtonModule],
  templateUrl: './comparativo.html',
  styleUrl: './comparativo.scss',
})
export class Comparativo {
  private api = inject(Api);
  private filtros = inject(EstadoFiltros);

  // todos los años, acotados al territorio y al subtipo elegidos
  protected resumen = rxResource({
    params: () => ({
      provincia: this.filtros.provincia(),
      canton: this.filtros.canton(),
      subtipo: this.filtros.subtipo(),
    }),
    stream: ({ params }) => this.api.resumen(params),
  });
  private datos = computed(() => (this.resumen.hasValue() ? this.resumen.value() : []));

  // se comparan todos los años; solo aplica el filtro de tipo
  protected filas = computed(() => filtrar(this.datos(), null, this.filtros.tipo_sujeto()));
  protected cambio = computed(() => cambio_total(this.filas()));

  protected grafico = computed(() => ({
    opciones: opciones_evolucion(this.filas()),
    tabla: tabla_evolucion(this.filas()),
    descripcion: descripcion_evolucion(this.filas()),
  }));

  protected readonly formato_pct = formato_pct;
  protected readonly formato_puntos = formato_puntos;
}
