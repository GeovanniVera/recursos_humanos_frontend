import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { permisoGuard } from './permiso.guard';

class RouterStub {
  createUrlTree(commands: unknown[]): UrlTree {
    return { commands } as unknown as UrlTree;
  }
}

const state = {} as RouterStateSnapshot;

function crearRuta(data: Record<string, unknown>): ActivatedRouteSnapshot {
  return { data } as unknown as ActivatedRouteSnapshot;
}

function setSesion(auth: AuthService, permisos: readonly string[] = []): void {
  (auth as unknown as { _sesion: { set: (v: unknown) => void } })._sesion.set({
    usuario_id: 1,
    empleado_id: 2,
    nombre: 'Ana',
    rol: 'ADMIN',
    permisos,
  });
}

describe('permisoGuard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: new RouterStub() },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
  });

  it('allows access when no permissions are declared on route data', () => {
    const result = TestBed.runInInjectionContext(() => permisoGuard(crearRuta({}), state));
    expect(result).toBe(true);
  });

  it('allows access when the session holds at least one required permission', () => {
    setSesion(TestBed.inject(AuthService), ['empleados.ver', 'catalogos.ver']);

    const result = TestBed.runInInjectionContext(() =>
      permisoGuard(crearRuta({ permisos: ['comunicados.crear', 'empleados.ver'] }), state),
    );
    expect(result).toBe(true);
  });

  it('redirects to /403 when the session lacks the required permissions', () => {
    setSesion(TestBed.inject(AuthService), ['empleados.ver']);

    const result = TestBed.runInInjectionContext(() =>
      permisoGuard(crearRuta({ permisos: ['bitacora.consultar'] }), state),
    ) as unknown as { commands: unknown[] };

    expect(result.commands).toEqual(['/403']);
  });

  it('redirects to /403 when the session has an empty permisos array (no permissive fallback)', () => {
    setSesion(TestBed.inject(AuthService), []);

    const denied = TestBed.runInInjectionContext(() =>
      permisoGuard(crearRuta({ permisos: ['bitacora.consultar'] }), state),
    ) as unknown as { commands: unknown[] };

    expect(denied.commands).toEqual(['/403']);
  });

  it('uses custom permisoRedirect when provided on route data', () => {
    setSesion(TestBed.inject(AuthService), ['comunicados.crear']);

    const denied = TestBed.runInInjectionContext(() =>
      permisoGuard(
        crearRuta({ permisos: ['dashboard.ver'], permisoRedirect: '/bienvenida' }),
        state,
      ),
    ) as unknown as { commands: unknown[] };

    expect(denied.commands).toEqual(['/bienvenida']);
  });
});
