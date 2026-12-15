import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

/** Opt-in token for page-level loads that should route to `/403` on HTTP 403. */
export const REDIRECT_ON_FORBIDDEN = new HttpContextToken<boolean>(() => false);

/** Opt-in token for critical loads that should route to `/500` on 5xx / network failures. */
export const REDIRECT_ON_SERVER_ERROR = new HttpContextToken<boolean>(() => false);

/**
 * Centralizes optional route redirection for `403` and `5xx` HTTP failures.
 *
 * Inline form actions keep their local error handling by default; callers that
 * represent whole-screen loads can opt into `/403` or `/500` via `HttpContext`.
 */
export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 403 && req.context.get(REDIRECT_ON_FORBIDDEN)) {
          void router.navigate(['/403']);
        } else if ((error.status === 0 || error.status >= 500) && req.context.get(REDIRECT_ON_SERVER_ERROR)) {
          void router.navigate(['/500']);
        }
      }
      return throwError(() => error);
    }),
  );
};
