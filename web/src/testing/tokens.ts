// tokens de prueba: firma falsa, solo para los tests

function base64url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function token_falso(datos: Record<string, unknown>): string {
  const cabecera = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  return `${cabecera}.${base64url(JSON.stringify(datos))}.firma-de-prueba`;
}

export function token_vigente(sub = 'usuario.prueba', rol = 'consulta'): string {
  return token_falso({ sub, rol, exp: Math.floor(Date.now() / 1000) + 3600 });
}

export function token_vencido(): string {
  return token_falso({
    sub: 'usuario.prueba',
    rol: 'consulta',
    exp: Math.floor(Date.now() / 1000) - 60,
  });
}
