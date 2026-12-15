import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, Injector, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { Observable, finalize, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  SesionResponse,
  SolicitarCodigoRequest,
  SolicitarCodigoResponse,
  VerificarCodigoRequest,
  VerificarCodigoResponse,
} from './auth.models';
import { TokenStorageService } from './token-storage.service';

/** Must match `rh_backoffice.sesion_inactividad_minutos` on the backend (30 min). */
export const SESION_INACTIVIDAD_MS = 30 * 60 * 1000;

/** Preventive notice shown 5 minutes before the inactivity timeout expires. */
export const AVISO_INACTIVIDAD_ANTES_MS = 5 * 60 * 1000;

/** Duration of the expired-session toast shown on the login screen. */
const EXPIRACION_TOAST_MS = 8000;

/**
 * Authentication state and the calls behind the passwordless flow.
 *
 * The signals are the only source of truth for the UI: the token is mirrored
 * into `TokenStorageService` so a reload keeps the session, but templates read
 * `token()`, `sesion()`, `rol()` and `estaAutenticado()`.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly injector = inject(Injector);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly _expiracionPendiente = signal(false);
  readonly expiracionPendiente = this._expiracionPendiente.asReadonly();
  private expiracionToastId: number | null = null;
  private avisoExpiracionToastId: number | null = null;
  private warningTimer: ReturnType<typeof setTimeout> | null = null;
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly baseUrl = `${environment.apiBaseUrl}/auth`;

  private readonly _token = signal<string | null>(this.tokenStorage.read());
  /** Read-only view of the bearer token currently in memory. */
  readonly token = this._token.asReadonly();

  private readonly _sesion = signal<SesionResponse | null>(null);
  /** Read-only view of the last session loaded from the backend. */
  readonly sesion = this._sesion.asReadonly();

  private readonly _redirect = signal<string | null>(null);
  /** Route asked for by the backend after the last successful verification. */
  readonly redirect = this._redirect.asReadonly();

  /** `true` while a token is present, no matter whether it is still valid. */
  readonly estaAutenticado = computed(() => this._token() !== null);

  /** Role of the loaded session, or `null` before it is known. */
  readonly rol = computed(() => this._sesion()?.rol ?? null);

  /** Effective resource permissions returned by the backend for the active role. */
  readonly permisos = computed<ReadonlySet<string>>(() => new Set(this._sesion()?.permisos ?? []));

  constructor() {
    this.destroyRef.onDestroy(() => this.detenerMonitorInactividad());
  }

  tienePermiso(clave: string): boolean {
    return this.permisos().has(clave);
  }

  /** Devuelve `true` si la sesión tiene al menos uno de los permisos indicados. */
  tieneAlgunPermiso(claves: readonly string[]): boolean {
    return claves.some((clave) => this.permisos().has(clave));
  }

  /** Devuelve `true` si la sesión tiene todos los permisos indicados. */
  tieneTodosLosPermisos(claves: readonly string[]): boolean {
    return claves.every((clave) => this.permisos().has(clave));
  }

  /** `POST /auth/otp` — asks for the six digit code. */
  solicitarCodigo(correo: string): Observable<SolicitarCodigoResponse> {
    const body: SolicitarCodigoRequest = { correo };
    return this.http.post<SolicitarCodigoResponse>(`${this.baseUrl}/otp`, body);
  }

  /**
   * `POST /auth/otp/verificar` — exchanges the code for a token.
   *
   * On success the token is persisted and the state signals are updated; errors
   * (wrong code, expired code, throttling) are left for the caller to handle.
   */
  verificarCodigo(correo: string, codigo: string): Observable<VerificarCodigoResponse> {
    const body: VerificarCodigoRequest = { correo, codigo };
    return this.http.post<VerificarCodigoResponse>(`${this.baseUrl}/otp/verificar`, body).pipe(
      tap((response) => {
        if (this.expiracionToastId !== null) {
          this.toast.dismiss(this.expiracionToastId, false);
          this.expiracionToastId = null;
        }
        this._expiracionPendiente.set(false);
        this.tokenStorage.write(response.token);
        this._token.set(response.token);
        this._redirect.set(response.redirect);
        this.registrarActividadServidor();
      }),
    );
  }

  /** `GET /auth/sesion` — loads the identity behind the current token. */
  cargarSesion(): Observable<SesionResponse> {
    const token = this.token();
    return this.http.get<SesionResponse>(`${this.baseUrl}/sesion`).pipe(
      tap((sesion) => {
        // An in-flight response must not restore permissions after expiration.
        if (token === this.token() && !this.expiracionPendiente()) {
          this._sesion.set(sesion);
          this.registrarActividadServidor();
        }
      }),
    );
  }

  /**
   * `POST /auth/logout` — destroys the token server side.
   *
   * The local state is cleared whether the call succeeds or fails: a revoked
   * user must still be able to throw away the token they are holding.
   */
  cerrarSesion(): Observable<unknown> {
    return this.http
      .post<unknown>(`${this.baseUrl}/logout`, {})
      .pipe(finalize(() => this.limpiarSesionLocal()));
  }

  /** Forgets the token and the session locally, without calling the backend. */
  limpiarSesionLocal(): void {
    this.detenerMonitorInactividad();
    this.tokenStorage.clear();
    this._token.set(null);
    this._sesion.set(null);
  }

  /**
   * Resets the client-side inactivity timers after a confirmed authenticated
   * exchange with the backend, dismissing any preventive warning toast.
   */
  registrarActividadServidor(): void {
    if (this._token() === null || this._expiracionPendiente()) {
      return;
    }

    this.detenerTimersInactividad();
    if (this.avisoExpiracionToastId !== null) {
      this.toast.dismiss(this.avisoExpiracionToastId, false);
      this.avisoExpiracionToastId = null;
    }

    const avisoEnMs = Math.max(1000, SESION_INACTIVIDAD_MS - AVISO_INACTIVIDAD_ANTES_MS);
    this.warningTimer = setTimeout(() => {
      this.warningTimer = null;
      this.mostrarAvisoPreventivo();
    }, avisoEnMs);

    this.expiryTimer = setTimeout(() => {
      this.expiryTimer = null;
      this.notificarSesionExpirada();
    }, SESION_INACTIVIDAD_MS);
  }

  /** Invalidate immediately, show the notice, and redirect directly to `/login`. */
  notificarSesionExpirada(): void {
    if (this._expiracionPendiente() || this.token() === null) return;
    this.limpiarSesionLocal();
    this._expiracionPendiente.set(true);
    this.expiracionToastId = this.toast.show(
      {
        type: 'error',
        title: 'Sesión expirada',
        message: 'Tu sesión ha expirado por inactividad. Inicia sesión nuevamente.',
      },
      {
        duration: EXPIRACION_TOAST_MS,
        onDismiss: () => {
          this.expiracionToastId = null;
        },
      },
    );

    void this.injector
      .get(Router)
      .navigate(['/login'], { replaceUrl: true })
      .catch(() => false)
      .finally(() => this._expiracionPendiente.set(false));
  }

  private mostrarAvisoPreventivo(): void {
    if (this._token() === null || this._expiracionPendiente() || this.avisoExpiracionToastId !== null) {
      return;
    }

    this.avisoExpiracionToastId = this.toast.show(
      {
        type: 'warning',
        title: 'Sesión por expirar',
        message:
          'Tu sesión se cerrará en 5 minutos por inactividad. Guarda tus cambios o realiza una acción para mantenerla activa.',
      },
      {
        duration: 0,
        onDismiss: () => {
          this.avisoExpiracionToastId = null;
        },
      },
    );
  }

  private detenerMonitorInactividad(): void {
    this.detenerTimersInactividad();
    if (this.avisoExpiracionToastId !== null) {
      this.toast.dismiss(this.avisoExpiracionToastId, false);
      this.avisoExpiracionToastId = null;
    }
  }

  private detenerTimersInactividad(): void {
    if (this.warningTimer !== null) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}
