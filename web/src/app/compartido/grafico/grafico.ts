import { Component, input } from '@angular/core';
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

  protected readonly id = `grafico-${++siguiente_id}`;
}
