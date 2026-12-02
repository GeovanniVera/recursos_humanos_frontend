import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Protects feature routes by resource permission declared in `route.data['permisos']`.
 *
 * When the active session carries granular permissions (`auth.permisos().size > 0`),
 * at least one required permission must be present; otherwise it redirects to `/403`
 * before mounting the feature component. For legacy/test sessions without a
 * `permisos` array, optional `rolesFallback` in route data is checked.
 */
export const permisoGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const requeridos = route.data['permisos'] as readonly string[] | undefined;
  if (!requeridos || requeridos.length === 0) {
    return true;
  }

  const tienePermisos = (auth.permisos?.().size ?? 0) > 0;
  if (tienePermisos) {
    const permitido = requeridos.some((permiso) => auth.tienePermiso(permiso));
    return permitido || router.createUrlTree(['/403']);
  }

  const rolesFallback = route.data['rolesFallback'] as readonly string[] | undefined;
  if (rolesFallback && rolesFallback.length > 0) {
    const rol = auth.rol();
    const permitido = rol !== null && rolesFallback.includes(rol);
    return permitido || router.createUrlTree(['/403']);
  }

  return true;
};
