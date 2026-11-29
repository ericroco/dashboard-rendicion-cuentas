import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';

import { BarraFiltros } from '../../compartido/barra-filtros/barra-filtros';
import { Estado } from '../../compartido/estado/estado';
import { Api } from '../../core/api';
import { Catalogos } from '../../core/catalogos';
import { guardar_archivo, nombre_descarga } from '../../core/descarga';
import { EstadoFiltros } from '../../core/estado-filtros';
import { ESTADOS, tipo_corto } from '../../core/etiquetas';
import {
  EstadoCumplimiento,
  ExtrasConsulta,
  FilaCumplimiento,
  FormatoDescarga,
} from '../../core/modelos';

export const POR_PAGINA = 25;
const FORMATOS: readonly FormatoDescarga[] = ['csv', 'json', 'xlsx'];
const MIN_BUSQUEDA = 2;

@Component({
  selector: 'app-consulta',
  imports: [
    BarraFiltros,
    Estado,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
  ],
  templateUrl: './consulta.html',
  styleUrl: './consulta.scss',
})
export class Consulta {
  private api = inject(Api);
  private catalogos = inject(Catalogos);
  protected filtros = inject(EstadoFiltros);

  // ##### filtros propios de la consulta

  protected estado = signal<EstadoCumplimiento | null>(null);
  protected texto = signal('');
  protected busqueda = signal<string | null>(null);
  // la parroquia vuelve a "todas" al cambiar de cantón
  protected parroquia = linkedSignal<string | null, string | null>({
    source: this.filtros.canton,
    computation: () => null,
  });

  protected parroquias = rxResource({
    params: () => this.filtros.canton() ?? undefined,
    stream: ({ params }) => this.catalogos.parroquias(params),
  });
  protected lista_parroquias = computed(() =>
    this.parroquias.hasValue() ? this.parroquias.value() : [],
  );

  private extras = computed<ExtrasConsulta>(() => ({
    estado: this.estado(),
    q: this.busqueda(),
    parroquia: this.parroquia(),
  }));

  // ##### resultados

  // al cambiar un filtro se vuelve a la primera página
  protected pagina = linkedSignal({
    source: () => ({ filtros: this.filtros.actuales(), extras: this.extras() }),
    computation: () => 0,
  });

  protected datos = rxResource({
    params: () => ({
      filtros: this.filtros.actuales(),
      extras: this.extras(),
      pagina: this.pagina(),
    }),
    stream: ({ params }) =>
      this.api.cumplimiento(params.filtros, params.pagina, POR_PAGINA, params.extras),
  });

  protected filas = computed(() => (this.datos.hasValue() ? this.datos.value().filas : []));
  protected hay_mas = computed(() => this.datos.hasValue() && this.datos.value().hay_mas);
  protected desde = computed(() => this.pagina() * POR_PAGINA + 1);
  protected hasta = computed(() => this.pagina() * POR_PAGINA + this.filas().length);

  protected readonly columnas = ['anio', 'sujeto', 'tipo', 'lugar', 'estado'];
  protected readonly formatos = FORMATOS;
  protected readonly estados = Object.entries(ESTADOS) as [EstadoCumplimiento, string][];

  protected descargando = signal<FormatoDescarga | null>(null);
  protected aviso_descarga = signal('');

  protected tipo(fila: FilaCumplimiento): string {
    return fila.subtipo ?? tipo_corto(fila.tipo_sujeto);
  }

  // parroquia, cantón y provincia sin repetir (Loja, Loja, Loja → Loja)
  protected lugar(fila: FilaCumplimiento): string {
    const partes = [fila.parroquia, fila.canton, fila.provincia].filter((p): p is string => !!p);
    return [...new Set(partes)].join(', ') || 'Sin territorio';
  }

  protected escribir(evento: Event): void {
    this.texto.set((evento.target as HTMLInputElement).value);
  }

  protected buscar(evento: Event): void {
    evento.preventDefault();
    const texto = this.texto().trim();
    this.busqueda.set(texto.length >= MIN_BUSQUEDA ? texto : null);
  }

  protected quitar_busqueda(): void {
    this.texto.set('');
    this.busqueda.set(null);
  }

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

    this.api.descargar(formato, filtros, this.extras()).subscribe({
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
