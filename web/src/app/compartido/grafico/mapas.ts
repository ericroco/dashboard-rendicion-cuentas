import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';

import { echarts } from './echarts';

export type NombreMapa = 'provincias' | 'cantones';

export interface RegionMapa {
  codigo: string;
  nombre: string;
}

export interface ColeccionMapa {
  type: 'FeatureCollection';
  features: readonly {
    type: 'Feature';
    properties: RegionMapa;
    geometry: { type: string; coordinates: unknown };
  }[];
}

export interface MapaCargado {
  id: string;
  regiones: readonly RegionMapa[];
}

type GeoEcharts = Parameters<typeof echarts.registerMap>[1];

// ##### mapas de public/mapas (los genera web/scripts/generar-mapas.mjs)

@Injectable({ providedIn: 'root' })
export class Mapas {
  private http = inject(HttpClient);

  // cada mapa se descarga y se registra en ECharts una sola vez
  private readonly cargas: Readonly<Record<NombreMapa, Observable<MapaCargado>>> = {
    provincias: this.descargar('provincias'),
    cantones: this.descargar('cantones'),
  };

  cargar(nombre: NombreMapa): Observable<MapaCargado> {
    return this.cargas[nombre];
  }

  private descargar(nombre: NombreMapa): Observable<MapaCargado> {
    const id = `ecuador-${nombre}`;
    return this.http.get<ColeccionMapa>(`/mapas/${nombre}.json`).pipe(
      map((geo) => {
        echarts.registerMap(id, geo as unknown as GeoEcharts);
        return { id, regiones: geo.features.map((f) => f.properties) };
      }),
      // si la descarga falla, la próxima suscripción vuelve a pedirla
      shareReplay(1),
    );
  }
}
