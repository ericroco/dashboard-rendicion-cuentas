import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import {
  CumplimientoTerritorio,
  ExtrasConsulta,
  FilaCumplimiento,
  Filtros,
  FormatoDescarga,
  NivelTerritorio,
  Pagina,
  Periodo,
  ResumenSubtipo,
  ResumenTipo,
  Sujeto,
  Territorio,
  TipoCatalogo,
} from './modelos';

const BASE = '/api';

type ValorParam = string | number | null | undefined;

// el resumen trae todos los años y tipos; se acota por territorio o subtipo
export type FiltrosResumen = Partial<Pick<Filtros, 'anio' | 'subtipo' | 'provincia' | 'canton'>>;

// ##### acceso a la API

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  periodos(): Observable<Periodo[]> {
    return this.http.get<Periodo[]>(`${BASE}/periodos`);
  }

  tipos(): Observable<TipoCatalogo[]> {
    return this.http.get<TipoCatalogo[]>(`${BASE}/tipos`);
  }

  resumen(filtros: FiltrosResumen = {}): Observable<ResumenTipo[]> {
    const params = armar_params({ ...filtros });
    return this.http.get<ResumenTipo[]>(`${BASE}/cumplimiento/resumen`, { params });
  }

  subtipos(filtros: Filtros): Observable<ResumenSubtipo[]> {
    const params = armar_params({ ...filtros });
    return this.http.get<ResumenSubtipo[]>(`${BASE}/cumplimiento/subtipos`, { params });
  }

  por_territorio(nivel: NivelTerritorio, filtros: Filtros): Observable<CumplimientoTerritorio[]> {
    const params = armar_params({ nivel, ...filtros });
    return this.http.get<CumplimientoTerritorio[]>(`${BASE}/cumplimiento/territorio`, { params });
  }

  cumplimiento(filtros: Filtros, pagina: number, por_pagina: number, extras?: ExtrasConsulta) {
    const todos = { ...filtros, ...extras };
    return this.paginar<FilaCumplimiento>(`${BASE}/cumplimiento`, todos, pagina, por_pagina);
  }

  sujetos(filtros: Filtros, pagina: number, por_pagina: number) {
    return this.paginar<Sujeto>(`${BASE}/sujetos`, { ...filtros }, pagina, por_pagina);
  }

  territorios(
    nivel: NivelTerritorio | null = null,
    provincia: string | null = null,
    canton: string | null = null,
  ): Observable<Territorio[]> {
    const params = armar_params({ nivel, provincia, canton });
    return this.http.get<Territorio[]>(`${BASE}/territorios`, { params });
  }

  descargar(formato: FormatoDescarga, filtros: Filtros, extras?: ExtrasConsulta): Observable<Blob> {
    const params = armar_params({ formato, ...filtros, ...extras });
    return this.http.get(`${BASE}/descargas/cumplimiento`, { params, responseType: 'blob' });
  }

  // la API no da el total: se pide una fila de más para saber si hay otra página
  private paginar<T>(
    url: string,
    filtros: Record<string, ValorParam>,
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
