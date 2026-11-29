import { HttpErrorResponse } from '@angular/common/http';
import { SiluetaEcuador } from '../../compartido/silueta-ecuador/silueta-ecuador';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';

import { Sesion } from '../../core/sesion';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    SiluetaEcuador,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private sesion = inject(Sesion);
  private router = inject(Router);
  private ruta = inject(ActivatedRoute);

  protected formulario = inject(NonNullableFormBuilder).group({
    usuario: ['', Validators.required],
    password: ['', Validators.required],
  });
  protected enviando = signal(false);
  protected error = signal<string | null>(null);

  protected entrar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { usuario, password } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.error.set(null);

    this.sesion.iniciar(usuario.trim(), password).subscribe({
      next: () => {
        const volver = this.ruta.snapshot.queryParamMap.get('volver');
        this.router.navigateByUrl(destino_seguro(volver));
      },
      error: (error: unknown) => {
        this.enviando.set(false);
        this.error.set(mensaje_error(error));
      },
    });
  }
}

// solo rutas internas del dashboard
export function destino_seguro(volver: string | null): string {
  if (volver === null || !volver.startsWith('/') || volver.startsWith('//')) {
    return '/';
  }
  return volver.startsWith('/login') ? '/' : volver;
}

function mensaje_error(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 401) {
    return 'Usuario o contraseña incorrectos.';
  }
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return 'No hay conexión con el servidor. Intente de nuevo más tarde.';
  }
  return 'No se pudo iniciar sesión. Intente de nuevo más tarde.';
}
