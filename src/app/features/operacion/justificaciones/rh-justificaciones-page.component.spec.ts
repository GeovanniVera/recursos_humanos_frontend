import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { JustificacionRhItem } from '../../../core/justificaciones/justificaciones-rh.models';
import { JustificacionesRhService } from '../../../core/justificaciones/justificaciones-rh.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { RhJustificacionesPage } from './rh-justificaciones-page.component';

const aprobada = { id: 42, folio: 'JUS-2026-0042', estado: 'aprobada' } as JustificacionRhItem;

describe('RhJustificacionesPage PDF', () => {
  const descargarPdf = vi.fn();

  beforeEach(() => {
    descargarPdf.mockReset();
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = vi.fn(() => 'blob:pdf-prueba');
        static override revokeObjectURL = vi.fn();
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    TestBed.configureTestingModule({
      imports: [RhJustificacionesPage],
      providers: [
        {
          provide: AuthService,
          useValue: {
            permisos: () => new Set(['justificaciones.ver']),
            rol: () => 'ADMIN',
            tienePermiso: () => false,
          },
        },
        {
          provide: JustificacionesRhService,
          useValue: {
            descargarPdf,
            listar: () =>
              of({ data: [], meta: { conteos: {}, current_page: 1, last_page: 1, total: 0 } }),
          },
        },
      ],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('downloads the backend Blob once, preserves loading, and revokes its URL', () => {
    vi.useFakeTimers();
    const respuesta = new Subject<Blob>();
    descargarPdf.mockReturnValue(respuesta);
    const fixture = TestBed.createComponent(RhJustificacionesPage);
    const page = fixture.componentInstance;
    page.descargarPdf(aprobada);
    page.descargarPdf(aprobada);
    expect(descargarPdf).toHaveBeenCalledExactlyOnceWith('JUS-2026-0042');
    expect(page.descargandoPdf()).toBe(true);
    respuesta.next(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
    respuesta.complete();
    expect(page.descargandoPdf()).toBe(false);
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:pdf-prueba');
  });

  it('releases pending URLs and timers when the page is destroyed', () => {
    vi.useFakeTimers();
    descargarPdf.mockReturnValue(of(new Blob(['%PDF-1.7'])));
    const fixture = TestBed.createComponent(RhJustificacionesPage);
    fixture.componentInstance.descargarPdf(aprobada);
    fixture.destroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:pdf-prueba');
    vi.advanceTimersByTime(30_000);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it('does not request unapproved records and displays backend errors consistently', () => {
    const respuesta = new Subject<Blob>();
    descargarPdf.mockReturnValue(respuesta);
    const page = TestBed.createComponent(RhJustificacionesPage).componentInstance;
    page.descargarPdf({ ...aprobada, estado: 'pendiente' });
    expect(descargarPdf).not.toHaveBeenCalled();
    page.descargarPdf(aprobada);
    respuesta.error(
      new HttpErrorResponse({ status: 422, error: new Blob(['{"message":"No aprobada"}']) }),
    );
    expect(page.descargandoPdf()).toBe(false);
    expect(TestBed.inject(ToastService).toasts()[0]).toMatchObject({
      type: 'error',
      title: 'No se pudo descargar el PDF.',
    });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('cancels an in-flight download when the page is destroyed', () => {
    const respuesta = new Subject<Blob>();
    descargarPdf.mockReturnValue(respuesta);
    const fixture = TestBed.createComponent(RhJustificacionesPage);
    fixture.componentInstance.descargarPdf(aprobada);
    fixture.destroy();
    respuesta.next(new Blob(['%PDF-1.7']));
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
