import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { token_vigente } from '../../testing/tokens';
import { CLAVE_TOKEN } from '../core/sesion';
import { Marco } from './marco';

describe('Marco', () => {
  let fixture: ComponentFixture<Marco>;
  let el: HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    sessionStorage.setItem(CLAVE_TOKEN, token_vigente('eri'));
    await TestBed.configureTestingModule({
      imports: [Marco],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(Marco);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('muestra el usuario y la navegación', () => {
    expect(el.querySelector('.cuenta__usuario')?.textContent).toContain('eri');
    expect(el.querySelector('nav a')?.textContent?.trim()).toBe('Inicio');
  });

  it('cerrar sesión borra el token y va al login', () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const boton = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Cerrar sesión'),
    );

    boton?.click();

    expect(sessionStorage.getItem(CLAVE_TOKEN)).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/login']);
  });

  it('el enlace de salto lleva el foco al contenido', () => {
    el.querySelector<HTMLAnchorElement>('.saltar-contenido')?.click();
    expect(document.activeElement).toBe(el.querySelector('main'));
  });
});
