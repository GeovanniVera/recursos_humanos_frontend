import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { create as createQrCode } from 'qrcode';
import { environment } from '../../../../environments/environment';
import { ComprobanteQrModal } from './comprobante-qr-modal.component';

describe('ComprobanteQrModal', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComprobanteQrModal],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  it('codifica la ruta publica /verificar/:token usando una matriz QR real', () => {
    const fixture = TestBed.createComponent(ComprobanteQrModal);
    const cmp = fixture.componentInstance;

    fixture.componentRef.setInput('tipo', 'justificacion');
    fixture.componentRef.setInput('tramiteId', 42);
    fixture.detectChanges();

    cmp.generar();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/v1/comprobantes/justificacion/42/qr`);
    expect(req.request.method).toBe('POST');

    const token = 'a'.repeat(48);
    req.flush({
      data: {
        token,
        datos_hash: 'hash-prueba',
        expira_en: '2026-12-09T19:00:00Z',
        ttl_segundos: 86400,
        formato: {
          tipo_tramite: 'justificacion',
          folio: 'JUS-2026-0042',
          estado: 'aprobada',
          fecha_solicitud: '2026-12-08',
          fecha_respuesta: null,
          observaciones_admin: null,
          autorizador: 'Departamento de Recursos Humanos',
          fecha_incidencia: '2026-12-09',
          trabajador: {
            nombre: 'Empleado Prueba',
            num_empleado: '1234',
            adscripcion: 'Sistemas',
            puesto: 'Analista',
            categoria: null,
          },
        },
      },
    });

    const expectedUrl = cmp.qrUrl();
    expect(expectedUrl).toMatch(/\/verificar\/a{48}$/);

    const expectedQr = createQrCode(expectedUrl!, { errorCorrectionLevel: 'M' });
    const expectedPad = 4;
    expect(cmp.qrSize()).toBe(expectedQr.modules.size + expectedPad * 2);
    expect(cmp.qrViewBox()).toBe(`0 0 ${cmp.qrSize()} ${cmp.qrSize()}`);

    const cells = cmp.qrCells();
    expect(cells.length).toBeGreaterThan(100);
    expect(cells[0]).toEqual({ x: expectedPad, y: expectedPad });
    expect(cmp.countdownText()).toBe('24:00:00');

    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Abrir Formato y Validación');
    expect(el.textContent).not.toContain('Renovar');
    expect(el.textContent).not.toContain('Hash SHA-256');
    expect(el.querySelector('svg.qr-seal-svg')).toBeNull();
  });
});
