import { HttpContext } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SKIP_INACTIVITY_RESET } from '../http/auth.interceptor';
import { ComunicadoDto } from './mensajeria.models';
import { MensajeriaService } from './mensajeria.service';

export type PermisoNotificacionSO = 'default' | 'granted' | 'denied' | 'unsupported';

const STORAGE_SONIDO = 'utn-rh.notif-sonido';
const STORAGE_SO = 'utn-rh.notif-so';
const POLL_INTERVAL_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private readonly mensajeria = inject(MensajeriaService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private usuarioIdActual: number | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private cargaInicialLista = false;
  private readonly conocidos = new Set<number>();

  readonly sonidoActivo = signal<boolean>(this.leerBool(STORAGE_SONIDO, true));
  readonly notificacionesActivas = signal<boolean>(this.leerBool(STORAGE_SO, true));
  readonly permisoSO = signal<PermisoNotificacionSO>(this.leerPermisoSO());

  constructor() {
    this.destroyRef.onDestroy(() => this.detener());
  }

  iniciar(usuarioId: number): void {
    if (this.usuarioIdActual === usuarioId && this.pollTimer !== null) {
      return;
    }

    this.detener();
    this.usuarioIdActual = usuarioId;
    this.cargaInicialLista = false;
    this.conocidos.clear();

    this.pollTimer = setInterval(() => this.consultar(), POLL_INTERVAL_MS);
  }

  detener(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.usuarioIdActual = null;
    this.cargaInicialLista = false;
    this.conocidos.clear();
  }

  toggleSonido(): void {
    const next = !this.sonidoActivo();
    this.sonidoActivo.set(next);
    this.guardarBool(STORAGE_SONIDO, next);
  }

  toggleNotificaciones(): void {
    const next = !this.notificacionesActivas();
    this.notificacionesActivas.set(next);
    this.guardarBool(STORAGE_SO, next);
  }

  async solicitarPermisoSO(): Promise<PermisoNotificacionSO> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      this.permisoSO.set('unsupported');
      return 'unsupported';
    }

    const resultado = await Notification.requestPermission();
    this.permisoSO.set(resultado);
    if (resultado === 'granted') {
      this.notificacionesActivas.set(true);
      this.guardarBool(STORAGE_SO, true);
    }
    return resultado;
  }

  probarNotificacion(): void {
    this.tocarDing(true);
    if (this.permisoSO() === 'granted' && this.notificacionesActivas()) {
      this.mostrarNotificacionSO(
        'Prueba de notificación · Recursos Humanos UTN',
        'Así recibirás los avisos cuando llegue un nuevo comunicado por autorizar.',
        'prueba',
      );
    }
  }

  consultar(): void {
    if (this.usuarioIdActual === null) return;

    const conteoPrevio = this.mensajeria.conteos().pendientes;
    const context = new HttpContext().set(SKIP_INACTIVITY_RESET, true);
    this.mensajeria.listarComunicados('pendientes', 1, undefined, 20, context).subscribe({
      next: (res) => {
        const items = res.comunicados;
        let nuevos: ComunicadoDto[] = [];

        if (!this.cargaInicialLista) {
          const diferencia = Math.max(0, res.conteos.pendientes - conteoPrevio);
          if (diferencia > 0) {
            nuevos = items.slice(0, diferencia);
          }
          for (const item of items) {
            this.conocidos.add(item.id);
          }
          this.cargaInicialLista = true;
        } else {
          for (const item of items) {
            if (!this.conocidos.has(item.id)) {
              nuevos.push(item);
            }
            this.conocidos.add(item.id);
          }
        }

        if (nuevos.length > 0) {
          this.tocarDing();
          const primero = nuevos[0];
          const titulo =
            nuevos.length === 1
              ? 'Nuevo comunicado por autorizar · Recursos Humanos UTN'
              : `${nuevos.length} nuevos comunicados por autorizar · Recursos Humanos UTN`;
          this.mostrarNotificacionSO(titulo, primero.asunto, `comunicado-${primero.id}`);
        }
      },
      error: () => {
        // Silencioso en polling en segundo plano; las vistas manejan sus propios errores.
      },
    });
  }

  private tocarDing(forzar = false): void {
    if ((!this.sonidoActivo() && !forzar) || typeof window === 'undefined') return;

    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const ahora = ctx.currentTime;

      const nota = (freq: number, inicio: number, duracion: number): void => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, inicio);
        gain.gain.setValueAtTime(0.001, inicio);
        gain.gain.exponentialRampToValueAtTime(0.16, inicio + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, inicio + duracion);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(inicio);
        osc.stop(inicio + duracion + 0.02);
      };

      nota(880, ahora, 0.18);
      nota(1174.66, ahora + 0.11, 0.28);

      setTimeout(() => void ctx.close(), 600);
    } catch {
      // El navegador puede bloquear audio hasta que exista interacción previa.
    }
  }

  private mostrarNotificacionSO(titulo: string, cuerpo: string, tag: string): void {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted' ||
      !this.notificacionesActivas()
    ) {
      return;
    }

    try {
      const notif = new Notification(titulo, {
        body: cuerpo,
        icon: '/favicon-utn.png',
        tag,
      });
      notif.onclick = () => {
        window.focus();
        void this.router.navigate(['/mensajeria/autorizaciones']);
        notif.close();
      };
    } catch {
      // Algunos entornos restringen Notification constructor.
    }
  }

  private leerPermisoSO(): PermisoNotificacionSO {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  }

  private leerBool(key: string, fallback: boolean): boolean {
    try {
      const val = localStorage.getItem(key);
      if (val === 'true') return true;
      if (val === 'false') return false;
      return fallback;
    } catch {
      return fallback;
    }
  }

  private guardarBool(key: string, value: boolean): void {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // Ignorar si storage está bloqueado.
    }
  }
}
