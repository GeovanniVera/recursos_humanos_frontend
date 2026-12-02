import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { App } from '../../app.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { authInterceptor } from '../http/auth.interceptor';
import { authGuard } from './auth.guard';
import {
  AVISO_INACTIVIDAD_ANTES_MS,
  AuthService,
  SESION_INACTIVIDAD_MS,
} from './auth.service';
import { TokenStorageService } from './token-storage.service';

@Component({ template: '<p>Ruta de prueba</p>' })
class TestScreen {}

describe('Expired session notification', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    TestBed.inject(TokenStorageService).write('old-token');
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.useRealTimers();
  });

  function reject(url: string): void {
    TestBed.inject(HttpTestingController)
      .expectOne(url)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
  }

  function request(url: string): void {
    TestBed.inject(HttpClient)
      .get(url)
      .subscribe({ error: () => {} });
  }

  it('invalidates immediately, keeps one error for concurrent 401s, blocks stale requests and redirects to /login', async () => {
    const auth = TestBed.inject(AuthService);
    const toast = TestBed.inject(ToastService);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    request('/protected/one');
    request('/protected/two');
    reject('/protected/one');
    reject('/protected/two');

    expect(auth.token()).toBeNull();
    expect(auth.sesion()).toBeNull();
    expect(auth.permisos().size).toBe(0);
    expect(TestBed.inject(TokenStorageService).read()).toBeNull();
    expect(toast.toasts()).toHaveLength(1);
    expect(toast.toasts()[0]).toMatchObject({ type: 'error', title: 'Sesión expirada' });
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/login'], { replaceUrl: true });

    request('/protected/blocked');
    TestBed.inject(HttpTestingController).expectNone('/protected/blocked');
    expect(
      TestBed.runInInjectionContext(() =>
        authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
      ),
    ).toBe(false);

    await vi.waitFor(() => {
      expect(auth.expiracionPendiente()).toBe(false);
    });
  });

  it('keeps router-outlet mounted and navigates directly to /login while showing the toast', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([
      { path: 'protected', component: TestScreen, canActivate: [authGuard] },
      { path: 'login', component: TestScreen },
    ]);
    const auth = TestBed.inject(AuthService);
    auth.cargarSesion().subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith('/auth/sesion'))
      .flush({ permisos: ['empleados.ver'] });

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    await router.navigateByUrl('/protected');
    expect(router.url).toBe('/protected');

    request('/protected/data');
    reject('/protected/data');
    await fixture.whenStable();

    expect(router.url).toBe('/login');
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.toast.is-error')?.getAttribute('role')).toBe('alert');
    expect(auth.expiracionPendiente()).toBe(false);

    await router.navigateByUrl('/protected');
    await fixture.whenStable();
    expect(router.url).toBe('/login');
  });

  it('shows a preventive warning 5 minutes before timeout and resets when the server responds', () => {
    vi.useFakeTimers();
    const auth = TestBed.inject(AuthService);
    const toast = TestBed.inject(ToastService);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    auth.cargarSesion().subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith('/auth/sesion'))
      .flush({ permisos: ['empleados.ver'] });

    vi.advanceTimersByTime(SESION_INACTIVIDAD_MS - AVISO_INACTIVIDAD_ANTES_MS);
    expect(toast.toasts()).toHaveLength(1);
    expect(toast.toasts()[0]).toMatchObject({ type: 'warning', title: 'Sesión por expirar' });
    expect(auth.token()).toBe('old-token');
    expect(navigate).not.toHaveBeenCalled();

    // Any successful authenticated server response resets the window and dismisses the warning.
    request('/protected/keepalive');
    TestBed.inject(HttpTestingController).expectOne('/protected/keepalive').flush({ ok: true });
    vi.advanceTimersByTime(300);
    expect(toast.toasts()).toHaveLength(0);

    // 10 more minutes should not expire yet because the timer was reset.
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(auth.token()).toBe('old-token');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('expires the session and redirects to /login after full inactivity timeout', () => {
    vi.useFakeTimers();
    const auth = TestBed.inject(AuthService);
    const toast = TestBed.inject(ToastService);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    auth.cargarSesion().subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith('/auth/sesion'))
      .flush({ permisos: ['empleados.ver'] });

    vi.advanceTimersByTime(SESION_INACTIVIDAD_MS);
    vi.advanceTimersByTime(300);

    expect(auth.token()).toBeNull();
    expect(toast.toasts()).toHaveLength(1);
    expect(toast.toasts()[0]).toMatchObject({ type: 'error', title: 'Sesión expirada' });
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/login'], { replaceUrl: true });
  });

  it('ignores unauthenticated OTP errors and cancels stale expiration state after a new login', () => {
    const auth = TestBed.inject(AuthService);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    request('/protected/late');
    auth.notificarSesionExpirada();

    auth.verificarCodigo('prueba@example.test', '123456').subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith('/auth/otp/verificar'))
      .flush({ token: 'new-token', redirect: '/' });

    reject('/protected/late');
    expect(auth.token()).toBe('new-token');
    expect(auth.expiracionPendiente()).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);

    auth.limpiarSesionLocal();
    auth.solicitarCodigo('prueba@example.test').subscribe({ error: () => {} });
    const otp = TestBed.inject(HttpTestingController).expectOne((req) =>
      req.url.endsWith('/auth/otp'),
    );
    otp.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.expiracionPendiente()).toBe(false);
  });

  it('keeps the expiration notice reachable when other notifications overflow', () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.inject(AuthService).notificarSesionExpirada();
    const toast = TestBed.inject(ToastService);
    const id = toast.toasts()[0].id;
    for (let index = 0; index < 6; index++) toast.show({ type: 'info', title: 'Aviso' });
    expect(toast.toasts().some((item) => item.id === id)).toBe(true);
    expect(toast.toasts()).toHaveLength(4);
  });

  it('does not restore permissions from a session response received after expiration', () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const auth = TestBed.inject(AuthService);
    auth.cargarSesion().subscribe();
    auth.notificarSesionExpirada();
    TestBed.inject(HttpTestingController)
      .expectOne((req) => req.url.endsWith('/auth/sesion'))
      .flush({ permisos: ['empleados.ver'] });
    expect(auth.sesion()).toBeNull();
    expect(auth.permisos().size).toBe(0);
  });
});
