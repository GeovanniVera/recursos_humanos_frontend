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
    expect(text).toContain('Comunicados y mensajería');
    expect(text).toContain('Redacta un comunicado nuevo');
    expect(text).toContain('Historial de envíos');

    // No debe mostrar pasos de autorización ni otros módulos no permitidos.
    expect(text).not.toContain('Revisa y aprueba o rechaza comunicados');
    expect(text).not.toContain('Padrón de empleados');
    expect(text).not.toContain('Panel general');

    // Los separadores inferiores solo muestran los módulos visibles.
    const marks = Array.from(host.querySelectorAll('.marks button')).map((b) =>
      b.textContent?.trim(),
    );
    expect(marks).toEqual(['Comunicados']);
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
