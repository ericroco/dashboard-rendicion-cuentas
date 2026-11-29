import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';

import { BarraFiltros } from '../../compartido/barra-filtros/barra-filtros';
import { Estado } from '../../compartido/estado/estado';
import { Grafico } from '../../compartido/grafico/grafico';
import { Api } from '../../core/api';
import { EstadoFiltros } from '../../core/estado-filtros';
import { TIPOS_SUJETO } from '../../core/etiquetas';
import { formato_entero, formato_pct } from '../../core/formato';
import { filtrar, sumar, ultimo_anio } from '../../core/resumen';
import { descripcion_por_tipo, opciones_por_tipo, tabla_por_tipo } from './grafico-tipo';

@Component({
  selector: 'app-inicio',
  imports: [BarraFiltros, Estado, Grafico, MatButtonModule],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio {
  private api = inject(Api);
  private filtros = inject(EstadoFiltros);

  protected resumen = rxResource({ stream: () => this.api.resumen(null) });
  private datos = computed(() => (this.resumen.hasValue() ? this.resumen.value() : []));

  // sin año elegido se muestra el último publicado
  protected es_ultimo = computed(() => this.filtros.anio() === null);
  protected anio = computed(() => this.filtros.anio() ?? ultimo_anio(this.datos()));
  protected filas = computed(() => filtrar(this.datos(), this.anio(), this.filtros.tipo_sujeto()));
  protected totales = computed(() => sumar(this.filas()));

  protected tipo_elegido = computed(
    () =>
      TIPOS_SUJETO.find((t) => t.valor === this.filtros.tipo_sujeto())?.etiqueta ??
      'Todos los tipos de sujeto',
  );

  protected grafico = computed(() => ({
    opciones: opciones_por_tipo(this.filas()),
    tabla: tabla_por_tipo(this.filas()),
    descripcion: descripcion_por_tipo(this.filas(), this.anio()),
  }));

  protected readonly formato_pct = formato_pct;
  protected readonly formato_entero = formato_entero;
}
