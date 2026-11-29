import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import {
  CumplimientoTerritorio,
  FilaCumplimiento,
  Filtros,
  FormatoDescarga,
  NivelTerritorio,
  Pagina,
  Periodo,
  ResumenTipo,
  Sujeto,
  Territorio,
} from './modelos';

const BASE = '/api';

type ValorParam = string | number | null | undefined;

// ##### acceso a la API

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  periodos(): Observable<Periodo[]> {
    return this.http.get<Periodo[]>(`${BASE}/periodos`);
  }

  resumen(anio: number | null): Observable<ResumenTipo[]> {
    const params = armar_params({ anio });
    return this.http.get<ResumenTipo[]>(`${BASE}/cumplimiento/resumen`, { params });
  }

  por_territorio(nivel: NivelTerritorio, filtros: Filtros): Observable<CumplimientoTerritorio[]> {
    const params = armar_params({ nivel, ...filtros });
    return this.http.get<CumplimientoTerritorio[]>(`${BASE}/cumplimiento/territorio`, { params });
  }

  cumplimiento(filtros: Filtros, pagina: number, por_pagina: number) {
    return this.paginar<FilaCumplimiento>(`${BASE}/cumplimiento`, filtros, pagina, por_pagina);
  }

  sujetos(filtros: Filtros, pagina: number, por_pagina: number) {
    return this.paginar<Sujeto>(`${BASE}/sujetos`, filtros, pagina, por_pagina);
  }

  territorios(nivel: NivelTerritorio | null = null): Observable<Territorio[]> {
    const params = armar_params({ nivel });
    return this.http.get<Territorio[]>(`${BASE}/territorios`, { params });
  }

  descargar(formato: FormatoDescarga, filtros: Filtros): Observable<Blob> {
    const params = armar_params({ formato, ...filtros });
    return this.http.get(`${BASE}/descargas/cumplimiento`, { params, responseType: 'blob' });
  }

  // la API no da el total: se pide una fila de más para saber si hay otra página
  private paginar<T>(
    url: string,
    filtros: Filtros,
    pagina: number,
    por_pagina: number,
  ): Observable<Pagina<T>> {
    const params = armar_params({ ...filtros, limite: por_pagina + 1, desde: pagina * por_pagina });
    return this.http
      .get<T[]>(url, { params })
      .pipe(
        map((filas) => ({ filas: filas.slice(0, por_pagina), hay_mas: filas.length > por_pagina })),
      );
  }
}

export function armar_params(valores: Record<string, ValorParam>): HttpParams {
  return Object.entries(valores)
    .filter(([, valor]) => valor !== null && valor !== undefined && valor !== '')
    .reduce((params, [clave, valor]) => params.set(clave, String(valor)), new HttpParams());
}
