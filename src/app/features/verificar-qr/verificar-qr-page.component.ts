import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, finalize, switchMap } from 'rxjs';
import { AlertBanner } from '../../shared/ui/alert-banner/alert-banner.component';
import { Button } from '../../shared/ui/button/button.component';
import { VerificarQrResponse } from '../../shared/ui/comprobante-qr/comprobante-qr.models';
import { ComprobanteQrService } from '../../shared/ui/comprobante-qr/comprobante-qr.service';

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

  readonly loading = signal(true);
  readonly verificacion = signal<VerificarQrResponse | null>(null);
  readonly formato = computed(() => this.verificacion()?.data?.formato ?? null);

  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const token = params.get('token')?.trim() ?? '';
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

  imprimirFormato(): void {
    // Sin funcionalidad por el momento.
  }
}
