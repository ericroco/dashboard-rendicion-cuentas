import { TestBed } from '@angular/core/testing';

import { EstadoCumplimiento } from '../../core/modelos';
import { Estado } from './estado';

describe('Estado', () => {
  it.each([
    ['CUMPLIDO', 'Cumplido'],
    ['INCUMPLIDO', 'Incumplido'],
    ['SIN_DETERMINAR', 'Sin determinar'],
  ] as const)('%s se muestra con ícono y el texto "%s"', async (estado, texto) => {
    const fixture = TestBed.createComponent(Estado);
    fixture.componentRef.setInput('estado', estado as EstadoCumplimiento);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.textContent?.trim()).toBe(texto);
    expect(el.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.estado')?.classList).toContain(`estado--${estado.toLowerCase()}`);
  });
});
