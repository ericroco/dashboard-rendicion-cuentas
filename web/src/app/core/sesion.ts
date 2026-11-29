import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map } from 'rxjs';

export const URL_LOGIN = '/api/auth/token';
export const CLAVE_TOKEN = 'rc_token';

export interface DatosToken {
  sub: string;
  rol: string;
  exp: number;
}

// ##### sesión del usuario

@Injectable({ providedIn: 'root' })
export class Sesion {
  private http = inject(HttpClient);
  private token = signal<string | null>(sessionStorage.getItem(CLAVE_TOKEN));

  readonly datos = computed(() => leer_token(this.token()));
  readonly usuario = computed(() => this.datos()?.sub ?? null);
  readonly rol = computed(() => this.datos()?.rol ?? null);

  activa(): boolean {
    const datos = this.datos();
    return datos !== null && datos.exp * 1000 > Date.now();
  }

  token_actual(): string | null {
    return this.activa() ? this.token() : null;
  }

  iniciar(usuario: string, password: string): Observable<void> {
    return this.http
      .post<{ access_token: string }>(URL_LOGIN, { usuario, password })
      .pipe(map((respuesta) => this.guardar(respuesta.access_token)));
  }

  cerrar(): void {
    sessionStorage.removeItem(CLAVE_TOKEN);
    this.token.set(null);
  }

  private guardar(token: string): void {
    if (leer_token(token) === null) {
      throw new Error('La API devolvió un token no válido');
    }
    sessionStorage.setItem(CLAVE_TOKEN, token);
    this.token.set(token);
  }
}

// ##### lectura del token

// solo lee el contenido; la firma la valida la API
export function leer_token(token: string | null): DatosToken | null {
  const partes = token?.split('.') ?? [];
  if (partes.length !== 3) {
    return null;
  }
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const datos = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof datos.sub !== 'string' || typeof datos.exp !== 'number') {
      return null;
    }
    return { sub: datos.sub, rol: String(datos.rol ?? ''), exp: datos.exp };
  } catch {
    return null;
  }
}
