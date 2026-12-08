import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { VerificarQrPage } from './verificar-qr-page.component';

describe('VerificarQrPage', () => {
  let httpMock: HttpTestingController;

  async function createWithToken(token: string | null): Promise<ComponentFixture<VerificarQrPage>> {
    await TestBed.configureTestingModule({
      imports: [VerificarQrPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap(token ? { token } : {})),
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(VerificarQrPage);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    httpMock?.verify();
    TestBed.resetTestingModule();
  });

  it('muestra los datos del documento autentico sin el hash y descarga PDF de justificacion', async () => {
    const fixture = await createWithToken('tok-valido-123');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/v1/verificar/tok-valido-123`);
    expect(req.request.method).toBe('GET');

    req.flush({
      valido: true,
      message: 'Documento Auténtico · Verificado por UTN',
      data: {
        token: 'tok-valido-123',
        datos_hash: '253f5299cc64eba8ef3e45cf314a5f69717494a1d7265b5c089b3af31e9bc18c',
        formato: {
          tipo_tramite: 'justificacion',
          folio: 'JUS-2026-0001',
          estado: 'aprobada',
          fecha_solicitud: '2026-12-08',
          fecha_respuesta: null,
          observaciones_admin: null,
          autorizador: 'Departamento de Recursos Humanos',
          fecha_incidencia: '2026-12-09',
          trabajador: {
            nombre: 'Super Administrador del Backoffice',
            num_empleado: '0001',
            adscripcion: 'Departamento de Recursos Humanos',
            puesto: 'Administrador',
            categoria: null,
          },
        },
      },
    });

    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    const utnLogo = el.querySelector<HTMLImageElement>('img.verify-utn-logo');
    const watermarkLogo = el.querySelector<HTMLImageElement>('img.verify-watermark-img');
    expect(utnLogo?.getAttribute('src')).toBe('/brand/logo-utn.svg');
    expect(watermarkLogo?.getAttribute('src')).toBe('/brand/logo-edomex.svg');
    expect(text).toContain('Documento Auténtico · Verificado por UTN');
    expect(text).toContain('JUS-2026-0001');
    expect(text).toContain('Super Administrador del Backoffice');
    expect(text).toContain('Departamento de Recursos Humanos');
    expect(text).toContain('9 de diciembre de 2026');
    expect(text).toContain('aprobada');
    expect(text).not.toContain('Hash:');
    expect(text).not.toContain('253f5299cc64eba8ef3e45cf314a5f69717494a1d7265b5c089b3af31e9bc18c');

    const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      (b.textContent ?? '').includes('Descargar PDF'),
    );
    expect(btn).toBeTruthy();
    expect(btn?.disabled).toBe(false);
    btn?.click();

    const pdfReq = httpMock.expectOne(`${environment.apiBaseUrl}/v1/verificar/tok-valido-123/pdf`);
    expect(pdfReq.request.method).toBe('GET');
    expect(pdfReq.request.responseType).toBe('blob');
    pdfReq.flush(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
  });

  it('muestra error y deshabilita Imprimir Formato cuando el token es invalido o expiro', async () => {
    const fixture = await createWithToken('tok-expirado');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/v1/verificar/tok-expirado`);
    req.flush(
      {
        valido: false,
        motivo: 'expirado',
        message: 'El código QR ha expirado (vigencia máxima de 24 horas).',
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );

    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    expect(text).toContain('Documento Inválido');
    expect(text).toContain('El código QR ha expirado');

    const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      (b.textContent ?? '').includes('Imprimir Formato'),
    );
    expect(btn?.disabled).toBe(true);
  });
});
