import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, tap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { TokenStorageService } from '../auth/token-storage.service';

/** Marks background polling requests so they do not reset the inactivity warning timer. */
export const SKIP_INACTIVITY_RESET = new HttpContextToken<boolean>(() => false);

/**
 * Attaches the bearer token to every outgoing request, refreshes the client-side
 * inactivity warning window on successful server responses, and drops the local
 * session when the backend answers `401`.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenStorage = inject(TokenStorageService);
  const auth = inject(AuthService);

  const token = tokenStorage.read();
  if (auth.expiracionPendiente() && !/\/auth\/otp(?:\/verificar)?$/.test(req.url)) {
    return throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Sesión expirada' }));
  }
  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    tap((event) => {
      if (
        event instanceof HttpResponse &&
        token !== null &&
        auth.token() === token &&
        !req.context.get(SKIP_INACTIVITY_RESET)
      ) {
        auth.registrarActividadServidor();
      }
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        if (token !== null && auth.token() === token) auth.notificarSesionExpirada();
      }
      return throwError(() => error);
    }),
  );
};
