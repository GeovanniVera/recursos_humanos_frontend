import { HttpClient } from '@angular/common/http';
import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

export type TemporadaId = 'none' | 'sep' | 'nov' | 'dic';
export type TemporadaEfectiva = TemporadaId | 'bday';

export interface CuentaRegresivaConfig {
  readonly titulo: string;
  readonly mes: number; // 1-12
  readonly dia: number;
  readonly texto: string;
}

export interface SelloTemporadaConfig {
  readonly icono: string;
  readonly etiqueta: string;
  readonly matasellos: string;
  readonly nota: string;
}

export interface TemporadaConfig {
  readonly id: TemporadaId;
  readonly etiqueta: string;
  readonly saludo: string;
  readonly cuentaRegresiva: CuentaRegresivaConfig | null;
  readonly sello: SelloTemporadaConfig;
  readonly coloresTira: readonly string[];
  readonly calaveritas: readonly string[];
}

const STORAGE_KEY_DECO = 'utn-rh.season-deco';

export const TEMPORADA_CONFIG: Record<TemporadaId, TemporadaConfig> = {
  none: {
    id: 'none',
    etiqueta: 'Normal',
    saludo: 'Buen día. Estos son tus accesos y pendientes de hoy.',
    cuentaRegresiva: null,
    sello: {
      icono: 'UT',
      etiqueta: 'RH',
      matasellos: 'ENVIADO',
      nota: 'Sello habitual de la ficha de comunicados.',
    },
    coloresTira: [],
    calaveritas: [],
  },
  sep: {
    id: 'sep',
    etiqueta: 'Septiembre · Mes Patrio',
    saludo: '¡Viva México! Les deseamos un mes patrio lleno de orgullo universitario.',
    cuentaRegresiva: {
      titulo: 'Cuenta regresiva',
      mes: 9,
      dia: 15,
      texto: 'para el Grito de Independencia',
    },
    sello: {
      icono: '★',
      etiqueta: 'VIVA MÉXICO',
      matasellos: '¡VIVA MÉXICO!',
      nota: 'En septiembre el sello lleva el tricolor y el matasellos celebra.',
    },
    coloresTira: ['#1f7a4d', '#ffffff', '#c8372d'],
    calaveritas: [],
  },
  nov: {
    id: 'nov',
    etiqueta: 'Noviembre · Día de Muertos',
    saludo: 'Hoy se pone la ofrenda. Gracias por acompañarnos un año más.',
    cuentaRegresiva: {
      titulo: 'Cuenta regresiva',
      mes: 11,
      dia: 2,
      texto: 'para el Día de Muertos',
    },
    sello: {
      icono: '☠',
      etiqueta: 'OFRENDA',
      matasellos: 'OFRENDA',
      nota: 'En noviembre el sello cambia a naranja cempasúchil con matasellos morado.',
    },
    coloresTira: ['#e8741a', '#7a3b9c', '#fff2cc', '#c25a0c'],
    calaveritas: [
      'La Catrina pasó por Nóminas\ny dejó este recado en la pared:\n«Entrega a tiempo tus papeles,\nque yo ya me voy a comer».',
      'Calaverita del archivo:\nsu expediente se perdió,\npero con su semáforo en verde\nel jefe ya no la lloró.',
      'Dice la muerte a Recursos Humanos:\n«No vengo por nadie hoy,\nsolo quiero ver mi pan de muerto\nen el buzón del comedor».',
    ],
  },
  dic: {
    id: 'dic',
    etiqueta: 'Diciembre · Felices Fiestas',
    saludo: 'Felices fiestas. Gracias por un año de trabajo en equipo.',
    cuentaRegresiva: {
      titulo: 'Cuenta regresiva',
      mes: 12,
      dia: 24,
      texto: 'para Nochebuena',
    },
    sello: {
      icono: '✶',
      etiqueta: 'FELIZ NAVIDAD',
      matasellos: 'FELIZ NAVIDAD',
      nota: 'En diciembre el sello se vuelve rojo y dorado, con foquitos arriba.',
    },
    coloresTira: ['#c8372d', '#c0902f', '#1f6b4a'],
    calaveritas: [],
  },
};

export const SELLO_CUMPLEANOS: SelloTemporadaConfig = {
  icono: '✦',
  etiqueta: 'CUMPLEAÑOS',
  matasellos: 'FELIZ CUMPLEAÑOS',
  nota: 'Hoy el sello es para ti, con los colores de tu día.',
};

/**
 * Determina la temporada activa según el calendario institucional.
 *
 * - Septiembre: 1 al 16 de septiembre.
 * - Noviembre (Día de Muertos): 28 de octubre al 3 de noviembre.
 * - Diciembre: 1 al 31 de diciembre.
 */
export function temporadaParaFecha(fecha: Date): TemporadaId {
  const mes = fecha.getMonth() + 1; // 1-12
  const dia = fecha.getDate();

  if (mes === 9 && dia >= 1 && dia <= 16) {
    return 'sep';
  }
  if ((mes === 10 && dia >= 28) || (mes === 11 && dia <= 3)) {
    return 'nov';
  }
  if (mes === 12 && dia >= 1 && dia <= 31) {
    return 'dic';
  }
  return 'none';
}

/**
 * Calcula la temporada visual activa por rango de fechas, cumpleaños y
 * preferencia del usuario, sincronizando `data-season` en `<html>`.
 */
@Injectable({ providedIn: 'root' })
export class TemporadaService {
  private readonly document = inject(DOCUMENT);
  private readonly http = inject(HttpClient, { optional: true });

  private readonly _fechaActual = signal<Date>(new Date());
  private readonly _decoracionGlobalActiva = signal<boolean>(true);
  private readonly _guardandoGlobal = signal<boolean>(false);
  private readonly _decoracionActiva = signal<boolean>(this.leerPreferencia());
  private readonly _previewTemporada = signal<TemporadaId | null>(null);
  private readonly _cumpleanosPreview = signal<boolean>(false);

  /** Estado global configurado por el Superadministrador para todo el sistema. */
  readonly decoracionGlobalActiva = this._decoracionGlobalActiva.asReadonly();

  /** Indica si se está guardando el ajuste global en el servidor. */
  readonly guardandoGlobal = this._guardandoGlobal.asReadonly();

  /** Si la decoración de temporada está habilitada por el usuario. */
  readonly decoracionActiva = this._decoracionActiva.asReadonly();

  /** Temporada forzada en modo vista previa (`null` = automático por fecha). */
  readonly previewTemporada = this._previewTemporada.asReadonly();

  /** Bandera de vista previa de cumpleaños. */
  readonly cumpleanosPreview = this._cumpleanosPreview.asReadonly();

  /** Temporada determinada por fecha o vista previa (sin considerar apagado). */
  readonly temporadaBase = computed<TemporadaId>(
    () => this._previewTemporada() ?? temporadaParaFecha(this._fechaActual()),
  );

  /** Temporada efectiva aplicada al DOM (`none` si está apagada global o localmente). */
  readonly temporadaEfectiva = computed<TemporadaEfectiva>(() => {
    if (!this._decoracionGlobalActiva() || !this._decoracionActiva()) {
      return 'none';
    }
    if (this._cumpleanosPreview()) {
      return 'bday';
    }
    return this.temporadaBase();
  });

  /** Indica si hay alguna decoración visual activa en este momento. */
  readonly decoracionVisible = computed(() => this.temporadaEfectiva() !== 'none');

  /** Configuración textual y cromática de la temporada base actual. */
  readonly config = computed<TemporadaConfig>(() => TEMPORADA_CONFIG[this.temporadaBase()]);

  /** Indica si hoy corresponde mostrar sello postal especial (solo fechas exactas o cumpleaños). */
  readonly selloEspecialActivo = computed<boolean>(() => {
    const efectiva = this.temporadaEfectiva();
    if (efectiva === 'none') {
      return false;
    }
    if (efectiva === 'bday') {
      return true;
    }
    if (this._previewTemporada() === efectiva) {
      return true;
    }
    const hoy = this._fechaActual();
    const mes = hoy.getMonth() + 1;
    const dia = hoy.getDate();
    if (efectiva === 'sep') return mes === 9 && (dia === 15 || dia === 16);
    if (efectiva === 'nov') return mes === 11 && (dia === 1 || dia === 2);
    if (efectiva === 'dic') return mes === 12 && (dia === 24 || dia === 25);
    return false;
  });

  /** Sello postal correspondiente a la temporada (normal fuera de la fecha exacta). */
  readonly selloActivo = computed<SelloTemporadaConfig>(() => {
    const efectiva = this.temporadaEfectiva();
    if (!this.selloEspecialActivo()) {
      return TEMPORADA_CONFIG.none.sello;
    }
    if (efectiva === 'bday') {
      return SELLO_CUMPLEANOS;
    }
    return TEMPORADA_CONFIG[efectiva].sello;
  });

  /** Días restantes hacia el hito de la temporada activa (`null` si no aplica). */
  readonly diasRestantes = computed<number | null>(() => {
    const efectiva = this.temporadaEfectiva();
    if (efectiva === 'none' || efectiva === 'bday') {
      return null;
    }
    const cd = TEMPORADA_CONFIG[efectiva].cuentaRegresiva;
    if (!cd) {
      return null;
    }
    const base = this.fechaReferenciaCuentaRegresiva(efectiva);
    const objetivo = new Date(base.getFullYear(), cd.mes - 1, cd.dia);
    const inicioHoy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    return Math.max(0, Math.round((objetivo.getTime() - inicioHoy.getTime()) / 86_400_000));
  });

  constructor() {
    effect(() => {
      const season = this.temporadaEfectiva();
      this.document.documentElement.setAttribute('data-season', season);
    });
  }

  setDecoracionActiva(activa: boolean): void {
    this._decoracionActiva.set(activa);
    this.guardarPreferencia(activa);
  }

  cargarConfiguracionGlobal(): void {
    if (!this.http) {
      return;
    }
    this.http
      .get<{ activa: boolean }>(`${environment.apiBaseUrl}/sistema/decoracion-temporada`)
      .subscribe({
        next: (res) => this._decoracionGlobalActiva.set(Boolean(res.activa)),
        error: () => {
          // Si falla la lectura inicial, mantiene el valor actual sin bloquear la UI.
        },
      });
  }

  setDecoracionGlobalActiva(activa: boolean): void {
    if (!this.http || this._guardandoGlobal()) {
      this._decoracionGlobalActiva.set(activa);
      return;
    }
    this._guardandoGlobal.set(true);
    this.http
      .put<{ activa: boolean }>(`${environment.apiBaseUrl}/sistema/decoracion-temporada`, {
        activa,
      })
      .subscribe({
        next: (res) => {
          this._decoracionGlobalActiva.set(Boolean(res.activa));
          this._guardandoGlobal.set(false);
        },
        error: () => {
          this._guardandoGlobal.set(false);
        },
      });
  }

  setDecoracionGlobalParaPruebas(activa: boolean): void {
    this._decoracionGlobalActiva.set(activa);
  }

  setPreviewTemporada(temporada: TemporadaId | null): void {
    this._previewTemporada.set(temporada);
  }

  setCumpleanosPreview(activo: boolean): void {
    this._cumpleanosPreview.set(activo);
  }

  setFechaActualParaPruebas(fecha: Date): void {
    this._fechaActual.set(fecha);
  }

  private fechaReferenciaCuentaRegresiva(temporada: Exclude<TemporadaId, 'none'>): Date {
    if (this._previewTemporada() === temporada) {
      const year = this._fechaActual().getFullYear();
      if (temporada === 'sep') return new Date(year, 8, 12);
      if (temporada === 'nov') return new Date(year, 10, 1);
      return new Date(year, 11, 9);
    }
    return this._fechaActual();
  }

  private leerPreferencia(): boolean {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_DECO);
      if (stored === '0' || stored === 'false') {
        return false;
      }
    } catch {
      // Storage no disponible.
    }
    return true;
  }

  private guardarPreferencia(activa: boolean): void {
    try {
      localStorage.setItem(STORAGE_KEY_DECO, activa ? '1' : '0');
    } catch {
      // Best-effort.
    }
  }
}
