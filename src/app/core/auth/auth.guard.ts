import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Protects every screen behind the session.
 *
 * A token alone is not enough: the identity behind it has to be loaded before
 * the shell renders, because the sidebar and the top bar read the role. When the
 * token is rejected the local session is dropped and the user goes to `/login`.
 * Transient server failures (5xx / network) preserve the token and route to `/500`.
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.token() === null) {
    if (!auth.expiracionPendiente()) void router.navigate(['/login']);
    return false;
  }

  if (auth.sesion() !== null) {
    return true;
  }

  return auth.cargarSesion().pipe(
    map(() => auth.token() !== null && !auth.expiracionPendiente()),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500)) {
        void router.navigate(['/500']);
        return of(false);
      }
      auth.limpiarSesionLocal();
      if (!auth.expiracionPendiente()) void router.navigate(['/login']);
      return of(false);
    }),
  );
};

/**
 * Keeps an authenticated user out of the login screen. The landing page is `/`
 * because the backend redirect is only known right after a verification.
 */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.token() === null) {
    return true;
  }

  void router.navigate(['/']);
  return false;
};
