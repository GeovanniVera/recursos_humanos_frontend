import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { TienePermisoDirective } from './tiene-permiso.directive';

@Component({
  imports: [TienePermisoDirective],
  template: `
    <button *appTienePermiso="'empleados.crear'" data-testid="crear">Crear</button>
    <button
      *appTienePermiso="['comunicados.autorizar', 'comunicados.enviar']"
      data-testid="any-com"
    >
      Autorizar o enviar
    </button>
    <button
      *appTienePermiso="['empleados.editar', 'empleados.ver']; modo: 'all'"
      data-testid="all-emp"
    >
      Editar con lectura
    </button>
  `,
})
class DirectivaPermisoHostComponent {}

function setPermisos(auth: AuthService, permisos: readonly string[]): void {
  (auth as unknown as { _sesion: { set: (v: unknown) => void } })._sesion.set({
    usuario_id: 1,
    empleado_id: 2,
    nombre: 'Ana',
    rol: 'ADMIN',
    permisos,
  });
}

describe('TienePermisoDirective', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('oculta y muestra elementos reactivamente según los permisos de la sesión', () => {
    const auth = TestBed.inject(AuthService);
    const fixture = TestBed.createComponent(DirectivaPermisoHostComponent);

    setPermisos(auth, []);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="crear"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="any-com"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="all-emp"]')).toBeNull();

    setPermisos(auth, ['empleados.crear', 'comunicados.enviar', 'empleados.editar']);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="crear"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="any-com"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="all-emp"]')).toBeNull();

    setPermisos(auth, ['empleados.editar', 'empleados.ver']);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="crear"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="all-emp"]')).not.toBeNull();
  });
});
