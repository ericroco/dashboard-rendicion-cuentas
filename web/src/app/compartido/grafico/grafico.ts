import { Component, input, output } from '@angular/core';
import type { EChartsCoreOption } from 'echarts/core';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';

import { echarts } from './echarts';
import { TablaDatos } from './tema';

let siguiente_id = 0;

@Component({
  selector: 'app-grafico',
  imports: [NgxEchartsDirective],
  providers: [provideEchartsCore({ echarts })],
  templateUrl: './grafico.html',
  styleUrl: './grafico.scss',
})
export class Grafico {
  readonly titulo = input.required<string>();
  // la lee el lector de pantalla en lugar del dibujo
  readonly descripcion = input.required<string>();
  readonly opciones = input.required<EChartsCoreOption>();
  readonly tabla = input.required<TablaDatos>();
  // código de la región del mapa en la que se hizo clic
  readonly region = output<string>();

  protected readonly id = `grafico-${++siguiente_id}`;

  protected al_clic(evento: { componentSubType?: string; name?: string }): void {
    if (evento.componentSubType === 'map' && evento.name) {
      this.region.emit(evento.name);
    }
  }
}
