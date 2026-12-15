import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { JustificacionesRhService } from './justificaciones-rh.service';

describe('JustificacionesRhService PDF', () => {
  it('requests a backend PDF as Blob using the visible folio', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const pdf = new Blob(['%PDF-1.7\n%%EOF'], { type: 'application/pdf' });
    let received: Blob | undefined;
    TestBed.inject(JustificacionesRhService)
      .descargarPdf('JUS-2026-0042')
      .subscribe((result) => (received = result));
    const request = http.expectOne((req) =>
      req.url.endsWith('/v1/rh/justificaciones/JUS-2026-0042/pdf'),
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    request.flush(pdf);
    expect(received).toBe(pdf);
    http.verify();
  });
});
