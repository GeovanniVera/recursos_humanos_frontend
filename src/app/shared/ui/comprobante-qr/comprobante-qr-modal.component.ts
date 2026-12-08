import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { create as createQrCode } from 'qrcode';
import { finalize } from 'rxjs';
import { AlertBanner } from '../alert-banner/alert-banner.component';
import { Button } from '../button/button.component';
import { FormatoUnicoData, TipoTramiteQr } from './comprobante-qr.models';
import { ComprobanteQrService } from './comprobante-qr.service';

export interface QrCell {
  x: number;
  y: number;
}

@Component({
  selector: 'app-comprobante-qr-modal',
  imports: [AlertBanner, Button],
  templateUrl: './comprobante-qr-modal.component.html',
  styleUrl: './comprobante-qr-modal.component.scss',
})
export class ComprobanteQrModal {
  private readonly service = inject(ComprobanteQrService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);

  readonly open = model(false);
  readonly tipo = input<TipoTramiteQr>('justificacion');
  readonly tramiteId = input<number | null>(null);

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('qrDialog');

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly token = signal<string | null>(null);
  readonly formato = signal<FormatoUnicoData | null>(null);
  readonly secondsLeft = signal(86400);

  private timer: ReturnType<typeof setInterval> | null = null;

  readonly countdownText = computed(() => {
    const s = Math.max(0, this.secondsLeft());
    const hrs = Math.floor(s / 3600);
    const min = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${min}:${sec}`;
    }
    return `${min}:${sec}`;
  });

  readonly qrUrl = computed<string | null>(() => {
    const t = this.token();
    if (!t) return null;
    const origin = this.document.location?.origin ?? '';
    return origin ? `${origin}/verificar/${t}` : `/verificar/${t}`;
  });

  private readonly qrMatrix = computed<{ size: number; cells: QrCell[] }>(() => {
    const url = this.qrUrl();
    if (!url) return { size: 29, cells: [] };
    return this.buildQrMatrix(url);
  });

  readonly qrSize = computed(() => this.qrMatrix().size);
  readonly qrViewBox = computed(() => `0 0 ${this.qrSize()} ${this.qrSize()}`);
  readonly qrCells = computed<QrCell[]>(() => this.qrMatrix().cells);

  constructor() {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const isOpen = this.open();
      if (!dialog) return;

      if (isOpen && !dialog.open) {
        dialog.showModal();
        this.generar();
      } else if (!isOpen && dialog.open) {
        this.stopTimer();
        dialog.close();
      }
    });

    this.destroyRef.onDestroy(() => this.stopTimer());
  }

  cerrar(): void {
    this.stopTimer();
    this.open.set(false);
  }

  generar(): void {
    const id = this.tramiteId();
    if (id === null) return;

    this.loading.set(true);
    this.error.set(null);

    this.service
      .generarQr(this.tipo(), id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.token.set(res.token);
          this.formato.set(res.formato);
          this.startCountdown(res.ttl_segundos || 86400);
        },
        error: (err: HttpErrorResponse) => {
          this.error.set(err.error?.message ?? 'No se pudo generar el código QR.');
        },
      });
  }

  imprimir(): void {
    window.print();
  }

  private startCountdown(seconds: number): void {
    this.stopTimer();
    this.secondsLeft.set(seconds);
    this.timer = setInterval(() => {
      const next = this.secondsLeft() - 1;
      if (next <= 0) {
        this.secondsLeft.set(0);
        this.stopTimer();
        this.cerrar();
        return;
      }
      this.secondsLeft.set(next);
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private buildQrMatrix(content: string): { size: number; cells: QrCell[] } {
    const qr = createQrCode(content, { errorCorrectionLevel: 'M' });
    const moduleCount = qr.modules.size;
    const pad = 4;
    const cells: QrCell[] = [];

    for (let r = 0; r < moduleCount; r++) {
      for (let c = 0; c < moduleCount; c++) {
        if (qr.modules.get(r, c)) {
          cells.push({ x: c + pad, y: r + pad });
        }
      }
    }

    return {
      size: moduleCount + pad * 2,
      cells,
    };
  }
}
