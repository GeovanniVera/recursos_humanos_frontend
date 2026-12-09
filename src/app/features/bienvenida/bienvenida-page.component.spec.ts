import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { BienvenidaPage } from './bienvenida-page.component';

function setSesion(auth: AuthService, rol: string, permisos: readonly string[]): void {
  (auth as unknown as { _sesion: { set: (v: unknown) => void } })._sesion.set({
    usuario_id: 1,
    empleado_id: 10,
    nombre: 'Laura Gómez',
    rol,
    permisos,
  });
}

describe('BienvenidaPage', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BienvenidaPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('construye la libreta únicamente con los módulos y pasos permitidos para el rol', () => {
    const auth = TestBed.inject(AuthService);
    setSesion(auth, 'SECRETARIA_CIRCULARES', ['comunicados.crear', 'comunicados.ver']);

    const fixture = TestBed.createComponent(BienvenidaPage);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const text = host.textContent ?? '';
    expect(text).toContain('Bienvenido, Laura Gómez');
    expect(text).toContain('Comunicados · Redactar y probar');
    expect(text).toContain('Comunicados · Borradores');
    expect(text).toContain('Comunicados · Historial');
    expect(text).toContain('Paso 1: escribe asunto y cuerpo');
    expect(text).toContain('Ir a Historial');

    // No debe mostrar pasos de autorización ni otros módulos no permitidos.
    expect(text).not.toContain('Comunicados · Autorizaciones');
    expect(text).not.toContain('Empleados · Búsqueda y filtros');
    expect(text).not.toContain('Panel general');

    // El índice rápido desplegable a la derecha solo muestra los módulos visibles.
    expect(host.querySelector('#manual-index-drawer')).toBeNull();
    host.querySelector<HTMLButtonElement>('.index-toggle')?.click();
    fixture.detectChanges();

    const items = Array.from(host.querySelectorAll('.drawer-item .drawer-title')).map((b) =>
      b.textContent?.trim(),
    );
    expect(items).toEqual([
      'Comunicados · Redactar y probar',
      'Comunicados · Borradores',
      'Comunicados · Historial',
    ]);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', ctrlKey: true }));
    fixture.detectChanges();
    expect(host.querySelector('#manual-index-drawer')).toBeNull();
  });

  it('permite navegar al módulo desde el botón de acción de la página sin voltear la hoja', () => {
    const auth = TestBed.inject(AuthService);
    setSesion(auth, 'SECRETARIA_CIRCULARES', ['comunicados.crear']);
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(BienvenidaPage);
    fixture.detectChanges();

    const goBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button.go',
    );
    expect(goBtn).not.toBeNull();
    goBtn!.click();

    expect(navSpy).toHaveBeenCalledWith('/mensajeria');
  });

  it('muestra aviso cuando la cuenta no tiene permisos asignados', () => {
    const auth = TestBed.inject(AuthService);
    setSesion(auth, 'SECRETARIA', []);

    const fixture = TestBed.createComponent(BienvenidaPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Tu cuenta aún no tiene módulos habilitados');
    expect(text).toContain('sin permisos asignados');
  });
});
