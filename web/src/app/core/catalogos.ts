import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';

import { Api } from './api';
import { NivelTerritorio, Periodo, Territorio, TipoCatalogo } from './modelos';

// catálogos que usan varias piezas a la vez: se piden una sola vez
@Injectable({ providedIn: 'root' })
export class Catalogos {
  private api = inject(Api);
  private territorios = new Map<string, Observable<Territorio[]>>();

  readonly periodos: Observable<Periodo[]> = this.api.periodos().pipe(shareReplay(1));
  readonly tipos: Observable<TipoCatalogo[]> = this.api.tipos().pipe(shareReplay(1));
  readonly simulado: Observable<boolean> = this.periodos.pipe(
    map((lista) => lista.some((p) => p.etiqueta.includes('simulado'))),
  );

  provincias(): Observable<Territorio[]> {
    return this.lista('PROVINCIA', null, null);
  }

  cantones(provincia: string): Observable<Territorio[]> {
    return this.lista('CANTON', provincia, null);
  }

  parroquias(canton: string): Observable<Territorio[]> {
    return this.lista('PARROQUIA', null, canton);
  }

  private lista(
    nivel: NivelTerritorio,
    provincia: string | null,
    canton: string | null,
  ): Observable<Territorio[]> {
    const clave = `${nivel}-${provincia ?? ''}-${canton ?? ''}`;
    const previa = this.territorios.get(clave);
    if (previa) {
      return previa;
    }
    // si la petición falla, la próxima suscripción vuelve a pedirla
    const nueva = this.api.territorios(nivel, provincia, canton).pipe(shareReplay(1));
    this.territorios.set(clave, nueva);
    return nueva;
  }
}
