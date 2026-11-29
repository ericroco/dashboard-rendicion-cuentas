import { TestBed } from '@angular/core/testing';

import { preparar_echarts } from '../../../testing/datos';
import { Grafico } from './grafico';

describe('Grafico', () => {
  beforeAll(() => preparar_echarts());

  it('muestra título, descripción accesible y la tabla equivalente', async () => {
    const fixture = TestBed.createComponent(Grafico);
    fixture.componentRef.setInput('titulo', 'Cumplimiento por tipo');
    fixture.componentRef.setInput('descripcion', 'GAD, 77,8 %');
    fixture.componentRef.setInput('opciones', {
      xAxis: { type: 'category', data: ['GAD'] },
      yAxis: { type: 'value' },
      series: [{ type: 'bar', data: [77.8] }],
    });
    fixture.componentRef.setInput('tabla', {
      columnas: ['Tipo', 'Cumplimiento'],
      filas: [['GAD', '77,8 %']],
    });
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('h2')?.textContent).toBe('Cumplimiento por tipo');
    expect(el.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('GAD, 77,8 %');
    expect(el.querySelectorAll('th[scope="col"]')).toHaveLength(2);
    expect(el.querySelector('th[scope="row"]')?.textContent).toBe('GAD');
    expect(el.querySelector('td')?.textContent).toBe('77,8 %');
    // ngx-echarts dibuja en el siguiente ciclo
    await vi.waitFor(() => expect(el.querySelector('.grafico__lienzo svg')).not.toBeNull());
  });
});
