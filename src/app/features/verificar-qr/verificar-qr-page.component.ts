import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, finalize, switchMap } from 'rxjs';
import { AlertBanner } from '../../shared/ui/alert-banner/alert-banner.component';
import { Button } from '../../shared/ui/button/button.component';
import { VerificarQrResponse } from '../../shared/ui/comprobante-qr/comprobante-qr.models';
import { ComprobanteQrService } from '../../shared/ui/comprobante-qr/comprobante-qr.service';
import { formatearFechaLegible } from '../../shared/utils/fecha-legible';

@Component({
  selector: 'app-verificar-qr-page',
  imports: [AlertBanner, Button],
  templateUrl: './verificar-qr-page.component.html',
  styleUrl: './verificar-qr-page.component.scss',
})
export class VerificarQrPage {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(ComprobanteQrService);
  private readonly destroyRef = inject(DestroyRef);

  readonly token = signal('');
  readonly loading = signal(true);
  readonly verificacion = signal<VerificarQrResponse | null>(null);
  readonly formato = computed(() => this.verificacion()?.data?.formato ?? null);
  readonly descargandoPdf = signal(false);
  readonly pdfError = signal<string | null>(null);
  readonly formatearFecha = formatearFechaLegible;
  private readonly pdfUrls = new Map<string, ReturnType<typeof setTimeout>>();

  constructor() {
    this.destroyRef.onDestroy(() => {
      for (const [url, timer] of this.pdfUrls) {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
      }
      this.pdfUrls.clear();
    });

    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const token = params.get('token')?.trim() ?? '';
          this.token.set(token);
          this.pdfError.set(null);
          if (!token) {
            this.loading.set(false);
            this.verificacion.set({
              valido: false,
              motivo: 'no_encontrado',
              message: 'Token de verificación no proporcionado.',
            });
            return EMPTY;
          }

          this.loading.set(true);
          this.verificacion.set(null);
          return this.service
            .verificarToken(token)
            .pipe(finalize(() => this.loading.set(false)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          this.verificacion.set(res);
        },
        error: (err: HttpErrorResponse) => {
          this.verificacion.set({
            valido: false,
            motivo: err.error?.motivo ?? 'error',
            message: err.error?.message ?? 'El documento no pudo ser verificado.',
            data: err.error?.data,
          });
        },
      });
  }

  descargarPdf(): void {
    const token = this.token();
    const doc = this.formato();
    if (!token || !doc || doc.tipo_tramite !== 'justificacion' || this.descargandoPdf()) {
      return;
    }

    this.descargandoPdf.set(true);
    this.pdfError.set(null);
    this.service
      .descargarPdfPorToken(token)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.descargandoPdf.set(false)),
      )
      .subscribe({
        next: (pdf) => {
          const url = URL.createObjectURL(pdf);
          const enlace = document.createElement('a');
          enlace.href = url;
          enlace.download = `justificacion-${doc.folio.replace(/[^A-Za-z0-9-]/g, '')}.pdf`;
          enlace.click();
          this.pdfUrls.set(
            url,
            setTimeout(() => {
              URL.revokeObjectURL(url);
              this.pdfUrls.delete(url);
            }, 30_000),
          );
        },
        error: () => {
          this.pdfError.set('No se pudo descargar el PDF del comprobante.');
        },
      });
  }

  imprimirFormato(): void {
    window.print();
  }
}
