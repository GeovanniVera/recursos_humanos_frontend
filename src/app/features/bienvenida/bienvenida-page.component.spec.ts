import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, beforeEach } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { TemporadaService } from '../../core/theme/temporada.service';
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
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BienvenidaPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('muestra el saludo personalizado, enlace al manual y accesos permitidos', () => {
    const auth = TestBed.inject(AuthService);
    setSesion(auth, 'SECRETARIA_CIRCULARES', ['comunicados.crear']);

    const fixture = TestBed.createComponent(BienvenidaPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Bienvenido, Laura Gómez');
    expect(text).toContain('Abrir manual del sistema');
    expect(text).toContain('Correos masivos');
    expect(text).toContain('Borradores');
    expect(text).not.toContain('Empleados');
  });

  it('cambia el saludo, cuenta regresiva y calaverita según la temporada', () => {
    const temporada = TestBed.inject(TemporadaService);
    temporada.setPreviewTemporada('nov');

    const fixture = TestBed.createComponent(BienvenidaPage);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Hoy se pone la ofrenda');
    expect(host.textContent).toContain('para el Día de Muertos');
    expect(host.querySelector('.calaverita')).not.toBeNull();
    expect(host.querySelector('.count-card')).not.toBeNull();
  });

  it('oculta los días restantes fuera de fechas marcadas y en cumpleaños', () => {
    const temporada = TestBed.inject(TemporadaService);
    temporada.setPreviewTemporada('none');

    const fixture = TestBed.createComponent(BienvenidaPage);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.count-card')).toBeNull();

    temporada.setPreviewTemporada('dic');
    temporada.setCumpleanosPreview(true);
    fixture.detectChanges();
    expect(host.querySelector('.count-card')).toBeNull();
    expect(host.querySelector('.bday-card')).not.toBeNull();
  });
});
