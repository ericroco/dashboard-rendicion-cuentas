import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { forkJoin } from 'rxjs';

import { BarraFiltros } from '../../compartido/barra-filtros/barra-filtros';
import { Estado } from '../../compartido/estado/estado';
import { Grafico } from '../../compartido/grafico/grafico';
import { Mapas, NivelMapa } from '../../compartido/grafico/mapas';
import { Api } from '../../core/api';
import { Catalogos } from '../../core/catalogos';
import { EstadoFiltros } from '../../core/estado-filtros';
import { TIPOS_SUJETO } from '../../core/etiquetas';
import { formato_entero, formato_pct, formato_puntos } from '../../core/formato';
import { filtrar, sumar, ultimo_anio } from '../../core/resumen';
import {
  descripcion_evolucion,
  opciones_evolucion,
  tabla_evolucion,
} from '../comparativo/grafico-evolucion';
import {
  descripcion_por_subtipo,
  descripcion_por_tipo,
  opciones_por_subtipo,
  opciones_por_tipo,
  tabla_por_subtipo,
  tabla_por_tipo,
} from './grafico-tipo';
import {
  NOMBRES_NIVEL,
  descripcion_mapa,
  opciones_mapa,
  tabla_mapa,
  unir,
} from './mapa-territorio';

const PLURAL_NIVEL: Readonly<Record<NivelMapa, string>> = {
  PROVINCIA: 'Provincias',
  CANTON: 'Cantones',
  PARROQUIA: 'Parroquias',
};

@Component({
  selector: 'app-inicio',
  imports: [BarraFiltros, Estado, Grafico, MatButtonModule],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio {
  private api = inject(Api);
  private mapas = inject(Mapas);
  private catalogos = inject(Catalogos);
  protected filtros = inject(EstadoFiltros);

  // todos los años y tipos, acotados al territorio y al subtipo elegidos
  protected resumen = rxResource({
    params: () => ({
      provincia: this.filtros.provincia(),
      canton: this.filtros.canton(),
      subtipo: this.filtros.subtipo(),
    }),
    stream: ({ params }) => this.api.resumen(params),
  });
  private datos = computed(() => (this.resumen.hasValue() ? this.resumen.value() : []));

  // sin año elegido se muestra el último publicado
  protected es_ultimo = computed(() => this.filtros.anio() === null);
  protected anio = computed(() => this.filtros.anio() ?? ultimo_anio(this.datos()));
  protected filas = computed(() => filtrar(this.datos(), this.anio(), this.filtros.tipo_sujeto()));
  protected totales = computed(() => sumar(this.filas()));
  protected de_cada_100 = computed(() => {
    const pct = this.totales().pct_cumplimiento;
    return pct === null ? null : Math.round(pct);
  });

  // variación frente al año anterior, si ese año tiene datos
  protected cambio = computed(() => {
    const anio = this.anio();
    const actual = this.totales().pct_cumplimiento;
    if (anio === null || actual === null) {
      return null;
    }
    const previo = sumar(filtrar(this.datos(), anio - 1, this.filtros.tipo_sujeto()));
    return previo.pct_cumplimiento === null
      ? null
      : Math.round((actual - previo.pct_cumplimiento) * 100) / 100;
  });

  // ##### nombres del territorio y del tipo elegidos

  private provincias = rxResource({ stream: () => this.catalogos.provincias() });
  private cantones = rxResource({
    params: () => this.filtros.provincia() ?? undefined,
    stream: ({ params }) => this.catalogos.cantones(params),
  });

  protected nombre_provincia = computed(() => {
    const lista = this.provincias.hasValue() ? this.provincias.value() : [];
    return lista.find((p) => p.codigo_cartografia === this.filtros.provincia())?.nombre ?? '';
  });
  protected nombre_canton = computed(() => {
    const lista = this.cantones.hasValue() ? this.cantones.value() : [];
    return lista.find((c) => c.codigo_cartografia === this.filtros.canton())?.nombre ?? '';
  });

  protected ambito = computed(() => {
    const lugar = this.filtros.canton()
      ? `${this.nombre_canton()}, ${this.nombre_provincia()}`
      : this.filtros.provincia()
        ? this.nombre_provincia()
        : 'Todo el país';
    const tipo =
      TIPOS_SUJETO.find((t) => t.valor === this.filtros.tipo_sujeto())?.etiqueta ??
      'Todos los tipos de sujeto';
    return `${lugar} · ${tipo}`;
  });

  // ##### mapa: el país por provincias, una provincia por cantones, un cantón por parroquias

  protected nivel_mapa = computed<NivelMapa>(() =>
    this.filtros.canton() ? 'PARROQUIA' : this.filtros.provincia() ? 'CANTON' : 'PROVINCIA',
  );

  protected mapa = rxResource({
    params: () => {
      const anio = this.anio();
      return anio === null
        ? undefined
        : { filtros: { ...this.filtros.actuales(), anio }, nivel: this.nivel_mapa() };
    },
    stream: ({ params }) =>
      forkJoin({
        filas: this.api.por_territorio(params.nivel, params.filtros),
        mapa: this.mapas.cargar({
          nivel: params.nivel,
          provincia: params.filtros.provincia,
          canton: params.filtros.canton,
        }),
      }),
  });

  protected titulo_mapa = computed(
    () => `Cumplimiento por ${NOMBRES_NIVEL[this.nivel_mapa()].singular}`,
  );

  protected grafico_mapa = computed(() => {
    if (!this.mapa.hasValue()) {
      return null;
    }
    const { filas, mapa } = this.mapa.value();
    const unidas = unir(filas, mapa);
    return {
      opciones: opciones_mapa(unidas, mapa),
      tabla: tabla_mapa(unidas, mapa.nivel),
      descripcion: descripcion_mapa(unidas, mapa, this.anio()),
    };
  });

  protected elegir_region(codigo: string): void {
    const nivel = this.nivel_mapa();
    if (nivel === 'PROVINCIA') {
      this.filtros.elegir_provincia(codigo);
    } else if (nivel === 'CANTON') {
      this.filtros.elegir_canton(codigo);
    }
  }

  // territorios con más y menos cumplimiento, junto al mapa
  protected ranking = computed(() => {
    if (!this.mapa.hasValue()) {
      return null;
    }
    const { filas, mapa } = this.mapa.value();
    const con_pct = unir(filas, mapa)
      .filter((f) => f.pct_cumplimiento !== null)
      .sort((a, b) => (b.pct_cumplimiento ?? 0) - (a.pct_cumplimiento ?? 0));
    const n = Math.min(5, Math.floor(con_pct.length / 2));
    return n === 0
      ? null
      : {
          titulo: PLURAL_NIVEL[mapa.nivel] + ' con más y menos cumplimiento',
          altos: con_pct.slice(0, n),
          bajos: con_pct.slice(-n).reverse(),
        };
  });

  // ##### por tipo de sujeto; con un tipo elegido, por subtipo

  protected subtipos = rxResource({
    params: () => {
      const anio = this.anio();
      const tipo = this.filtros.tipo_sujeto();
      return anio === null || tipo === null
        ? undefined
        : { ...this.filtros.actuales(), anio, subtipo: null };
    },
    stream: ({ params }) => this.api.subtipos(params),
  });

  protected grafico_tipos = computed(() => {
    if (this.filtros.tipo_sujeto() && this.subtipos.hasValue()) {
      const filas = this.subtipos.value();
      return {
        titulo: 'Cumplimiento por subtipo',
        opciones: opciones_por_subtipo(filas),
        tabla: tabla_por_subtipo(filas),
        descripcion: descripcion_por_subtipo(filas, this.anio()),
      };
    }
    return {
      titulo: 'Cumplimiento por tipo de sujeto',
      opciones: opciones_por_tipo(this.filas()),
      tabla: tabla_por_tipo(this.filas()),
      descripcion: descripcion_por_tipo(this.filas(), this.anio()),
    };
  });

  // ##### evolución de todos los años

  protected evolucion = computed(() => {
    const filas = filtrar(this.datos(), null, this.filtros.tipo_sujeto());
    return {
      opciones: opciones_evolucion(filas),
      tabla: tabla_evolucion(filas),
      descripcion: descripcion_evolucion(filas),
    };
  });

  protected readonly formato_pct = formato_pct;
  protected readonly formato_entero = formato_entero;
  protected readonly formato_puntos = formato_puntos;
}
