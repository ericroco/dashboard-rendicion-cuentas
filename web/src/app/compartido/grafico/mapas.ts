import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';

import { echarts } from './echarts';

export type NivelMapa = 'PROVINCIA' | 'CANTON' | 'PARROQUIA';

export interface RegionMapa {
  codigo: string;
  nombre: string;
  provincia?: string;
  canton?: string;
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
  nivel: NivelMapa;
  regiones: readonly RegionMapa[];
}

// el país por provincias, una provincia por cantones o un cantón por parroquias
export interface PedidoMapa {
  nivel: NivelMapa;
  provincia?: string | null;
  canton?: string | null;
}

interface Ubicacion {
  archivo: string;
  id: string;
  incluir: (region: RegionMapa) => boolean;
}

type GeoEcharts = Parameters<typeof echarts.registerMap>[1];

export function ubicar(pedido: PedidoMapa): Ubicacion {
  const { nivel, provincia, canton } = pedido;
  if (nivel === 'PARROQUIA' && canton) {
    return {
      archivo: `parroquias/${canton.slice(0, 2)}`,
      id: `ecuador-parroquias-${canton}`,
      incluir: (r) => r.canton === canton,
    };
  }
  if (nivel === 'CANTON' && provincia) {
    return {
      archivo: 'cantones',
      id: `ecuador-cantones-${provincia}`,
      incluir: (r) => r.provincia === provincia,
    };
  }
  return { archivo: 'provincias', id: 'ecuador-provincias', incluir: () => true };
}

// ##### mapas de public/mapas (los genera web/scripts/generar-mapas.mjs)

@Injectable({ providedIn: 'root' })
export class Mapas {
  private http = inject(HttpClient);
  private archivos = new Map<string, Observable<ColeccionMapa>>();

  // cada archivo se descarga una vez; cada recorte se registra en ECharts una vez
  cargar(pedido: PedidoMapa): Observable<MapaCargado> {
    const { archivo, id, incluir } = ubicar(pedido);
    return this.archivo(archivo).pipe(
      map((geo) => {
        const features = geo.features.filter((f) => incluir(f.properties));
        if (!echarts.getMap(id)) {
          echarts.registerMap(id, { ...geo, features } as unknown as GeoEcharts);
        }
        return { id, nivel: pedido.nivel, regiones: features.map((f) => f.properties) };
      }),
    );
  }

  private archivo(ruta: string): Observable<ColeccionMapa> {
    const previo = this.archivos.get(ruta);
    if (previo) {
      return previo;
    }
    // si la descarga falla, la próxima suscripción vuelve a pedirla
    const nuevo = this.http.get<ColeccionMapa>(`/mapas/${ruta}.json`).pipe(shareReplay(1));
    this.archivos.set(ruta, nuevo);
    return nuevo;
  }
}
