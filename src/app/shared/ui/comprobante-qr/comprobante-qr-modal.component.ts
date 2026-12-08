import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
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
import { finalize } from 'rxjs';
import { AlertBanner } from '../alert-banner/alert-banner.component';
import { Button } from '../button/button.component';
import {
  FormatoUnicoData,
  TipoTramiteQr,
  VerificarQrResponse,
} from './comprobante-qr.models';
import { ComprobanteQrService } from './comprobante-qr.service';

export interface QrCell {
  x: number;
  y: number;
}

const INCIDENCIAS_FORMATO = [
  'Retardo',
  'Omisión de entrada',
  'Salida anticipada',
  'Falta',
  'Omisión de salida',
] as const;

@Component({
  selector: 'app-comprobante-qr-modal',
  imports: [AlertBanner, Button],
  templateUrl: './comprobante-qr-modal.component.html',
  styleUrl: './comprobante-qr-modal.component.scss',
})
export class ComprobanteQrModal {
  private readonly service = inject(ComprobanteQrService);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = model(false);
  readonly tipo = input<TipoTramiteQr>('justificacion');
  readonly tramiteId = input<number | null>(null);

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('qrDialog');

  readonly step = signal<1 | 2>(1);
  readonly loading = signal(false);
  readonly verifying = signal(false);
  readonly error = signal<string | null>(null);

  readonly token = signal<string | null>(null);
  readonly datosHash = signal<string | null>(null);
  readonly formato = signal<FormatoUnicoData | null>(null);
  readonly verificacion = signal<VerificarQrResponse | null>(null);
  readonly secondsLeft = signal(600);

  readonly incidenciasFormato = INCIDENCIAS_FORMATO;

  private timer: ReturnType<typeof setInterval> | null = null;

  readonly countdownText = computed(() => {
    const s = Math.max(0, this.secondsLeft());
    const min = String(Math.floor(s / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    return `${min}:${sec}`;
  });

  readonly qrCells = computed<QrCell[]>(() => {
    const t = this.token();
    if (!t) return [];
    return this.buildDeterministicQrCells(t);
  });

  constructor() {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const isOpen = this.open();
      if (!dialog) return;

      if (isOpen && !dialog.open) {
        dialog.showModal();
        this.step.set(1);
        this.verificacion.set(null);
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
          this.datosHash.set(res.datos_hash);
          this.formato.set(res.formato);
          this.startCountdown(res.ttl_segundos || 600);
        },
        error: (err: HttpErrorResponse) => {
          this.error.set(err.error?.message ?? 'No se pudo generar el código QR.');
        },
      });
  }

  irAValidacion(): void {
    const tok = this.token();
    if (!tok) return;

    this.step.set(2);
    this.verifying.set(true);
    this.verificacion.set(null);

    this.service
      .verificarToken(tok)
      .pipe(finalize(() => this.verifying.set(false)))
      .subscribe({
        next: (res) => {
          this.verificacion.set(res);
          if (res.data?.formato) {
            this.formato.set(res.data.formato);
          }
        },
        error: (err: HttpErrorResponse) => {
          this.verificacion.set({
            valido: false,
            motivo: err.error?.motivo ?? 'error',
            message: err.error?.message ?? 'El documento no pudo ser verificado.',
          });
        },
      });
  }

  volverAQr(): void {
    this.step.set(1);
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

  private buildDeterministicQrCells(seedText: string): QrCell[] {
    const size = 25;
    const pad = 2;
    const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = border || center;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        const inTiming = r === 6 || c === 6;
        if (inFinder || inTiming) continue;

        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = ((hash >>> 0) & 1) === 1;
      }
    }

    const cells: QrCell[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) {
          cells.push({ x: c + pad, y: r + pad });
        }
      }
    }
    return cells;
  }
}
