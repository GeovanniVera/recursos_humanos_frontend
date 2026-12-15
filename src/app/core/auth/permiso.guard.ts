import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Protege rutas por permisos declarados en `route.data['permisos']`.
 *
 * Requiere al menos uno de los permisos indicados; si la sesión no lo tiene
 * (incluyendo sesiones con `permisos: []`), redirige a `route.data['permisoRedirect']`
 * o a `/403`.
 */
export const permisoGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const requeridos = route.data['permisos'] as readonly string[] | undefined;
  if (!requeridos || requeridos.length === 0) {
    return true;
  }

  if (auth.tieneAlgunPermiso(requeridos)) {
    return true;
  }

  const redirect = (route.data['permisoRedirect'] as string | undefined) ?? '/403';
  return router.createUrlTree([redirect]);
};
