import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { authInterceptor } from '../http/auth.interceptor';
import { MensajeriaService } from './mensajeria.service';
import { NotificacionesService } from './notificaciones.service';

const URL_COMUNICADOS = `${environment.apiBaseUrl}/mensajeria/comunicados`;

describe('NotificacionesService', () => {
  let service: NotificacionesService;
  let httpMock: HttpTestingController;
  let mensajeria: MensajeriaService;
  const originalNotification = (globalThis as { Notification?: unknown }).Notification;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.useFakeTimers();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(NotificacionesService);
    httpMock = TestBed.inject(HttpTestingController);
    mensajeria = TestBed.inject(MensajeriaService);
  });

  afterEach(() => {
    service.detener();
    httpMock.verify();
    vi.useRealTimers();
    if (originalNotification === undefined) {
      delete (globalThis as { Notification?: unknown }).Notification;
    } else {
      (globalThis as { Notification?: unknown }).Notification = originalNotification;
    }
  });

  it('persists sound and OS notification toggles in localStorage', () => {
    expect(service.sonidoActivo()).toBe(true);
    expect(service.notificacionesActivas()).toBe(true);

    service.toggleSonido();
    service.toggleNotificaciones();

    expect(service.sonidoActivo()).toBe(false);
    expect(service.notificacionesActivas()).toBe(false);
    expect(localStorage.getItem('utn-rh.notif-sonido')).toBe('false');
    expect(localStorage.getItem('utn-rh.notif-so')).toBe('false');
  });

  it('requests OS permission and fires a test notification when granted', async () => {
    const instances: { title: string; options: NotificationOptions; onclick: (() => void) | null }[] =
      [];
    class FakeNotification {
      static permission: NotificationPermission = 'default';
      static requestPermission = vi.fn(async () => {
        FakeNotification.permission = 'granted';
        return 'granted' as NotificationPermission;
      });
      onclick: (() => void) | null = null;
      close = vi.fn();
      constructor(title: string, options: NotificationOptions) {
        instances.push({ title, options, onclick: null });
      }
    }
    (globalThis as { Notification?: unknown }).Notification = FakeNotification;

    const result = await service.solicitarPermisoSO();
    expect(result).toBe('granted');
    expect(service.permisoSO()).toBe('granted');

    service.probarNotificacion();
    expect(instances).toHaveLength(1);
    expect(instances[0].title).toContain('Prueba de notificación');
  });

  it('notifies only when new pending comunicados appear on subsequent polls without resetting inactivity', () => {
    const instances: { title: string; options: NotificationOptions; instance: FakeNotification }[] =
      [];
    class FakeNotification {
      static permission: NotificationPermission = 'granted';
      static requestPermission = vi.fn(async () => 'granted' as NotificationPermission);
      onclick: (() => void) | null = null;
      close = vi.fn();
      constructor(title: string, options: NotificationOptions) {
        instances.push({ title, options, instance: this });
      }
    }
    (globalThis as { Notification?: unknown }).Notification = FakeNotification;

    const auth = TestBed.inject(AuthService);
    const registrarSpy = vi.spyOn(auth, 'registrarActividadServidor');
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    // Simular conteo inicial cargado por Sidebar (1 pendiente ya existente)
    mensajeria.refrescarConteos();
    httpMock
      .expectOne((r) => r.url === URL_COMUNICADOS && r.params.get('por_pagina') === '1')
      .flush({
        comunicados: [],
        conteos: { pendientes: 1, aprobados: 0, rechazados: 0, borradores: 0 },
        meta: { current_page: 1, last_page: 1, per_page: 1, total: 1 },
      });

    service.iniciar(7);

    // Primer poll (30s): sigue en 1 pendiente, solo registra conocidos
    vi.advanceTimersByTime(30_000);
    httpMock
      .expectOne((r) => r.url === URL_COMUNICADOS && r.params.get('estatus') === 'pendientes')
      .flush({
        comunicados: [{ id: 10, asunto: 'Aviso previo' }],
        conteos: { pendientes: 1, aprobados: 0, rechazados: 0, borradores: 0 },
        meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
      });
    expect(instances).toHaveLength(0);

    // Segundo poll (60s): llega un nuevo pendiente (id 11)
    vi.advanceTimersByTime(30_000);
    httpMock
      .expectOne((r) => r.url === URL_COMUNICADOS && r.params.get('estatus') === 'pendientes')
      .flush({
        comunicados: [
          { id: 11, asunto: 'Nueva circular de nómina' },
          { id: 10, asunto: 'Aviso previo' },
        ],
        conteos: { pendientes: 2, aprobados: 0, rechazados: 0, borradores: 0 },
        meta: { current_page: 1, last_page: 1, per_page: 20, total: 2 },
      });

    expect(instances).toHaveLength(1);
    expect(instances[0].title).toContain('Nuevo comunicado por autorizar');
    expect(instances[0].options.body).toBe('Nueva circular de nómina');
    expect(registrarSpy).not.toHaveBeenCalled();

    instances[0].instance.onclick?.();
    expect(navigateSpy).toHaveBeenCalledWith(['/mensajeria/autorizaciones']);
    expect(instances[0].instance.close).toHaveBeenCalled();
  });
});
