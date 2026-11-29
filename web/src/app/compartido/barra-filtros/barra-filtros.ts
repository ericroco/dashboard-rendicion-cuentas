import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import { Catalogos } from '../../core/catalogos';
import { EstadoFiltros } from '../../core/estado-filtros';
import { TIPOS_SUJETO } from '../../core/etiquetas';

@Component({
  selector: 'app-barra-filtros',
  imports: [MatFormFieldModule, MatSelectModule],
  templateUrl: './barra-filtros.html',
  styleUrl: './barra-filtros.scss',
})
export class BarraFiltros {
  private catalogos = inject(Catalogos);
  protected estado = inject(EstadoFiltros);
  protected tipos = TIPOS_SUJETO;

  // el comparativo muestra todos los años y no usa este filtro
  readonly con_periodo = input(true);

  protected periodos = rxResource({ stream: () => this.catalogos.periodos });
  private catalogo = rxResource({ stream: () => this.catalogos.tipos });
  protected provincias = rxResource({ stream: () => this.catalogos.provincias() });
  // los cantones se piden recién cuando hay una provincia elegida
  protected cantones = rxResource({
    params: () => this.estado.provincia() ?? undefined,
    stream: ({ params }) => this.catalogos.cantones(params),
  });

  protected subtipos = computed(() => {
    const tipo = this.estado.tipo_sujeto();
    const lista = this.catalogo.hasValue() ? this.catalogo.value() : [];
    return lista.find((t) => t.tipo_sujeto === tipo)?.subtipos ?? [];
  });

  protected lista_periodos = computed(() =>
    this.periodos.hasValue() ? this.periodos.value() : [],
  );
  protected lista_provincias = computed(() =>
    this.provincias.hasValue() ? this.provincias.value() : [],
  );
  protected lista_cantones = computed(() =>
    this.cantones.hasValue() ? this.cantones.value() : [],
  );

  protected sin_periodos = computed(
    () => this.periodos.hasValue() && this.periodos.value().length === 0,
  );
  protected error = computed(() => Boolean(this.periodos.error() || this.provincias.error()));
}
