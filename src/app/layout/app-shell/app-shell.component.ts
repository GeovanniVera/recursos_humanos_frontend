import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarStateService } from '../../core/layout/sidebar-state.service';
import { TemporadaEfectiva, TemporadaService } from '../../core/theme/temporada.service';
import { Sidebar } from '../sidebar/sidebar.component';
import { Topbar } from '../topbar/topbar.component';

interface StripItem {
  readonly index: number;
  readonly color: string;
  readonly holeColor: string;
  readonly delay: string;
}

interface FloatingParticle {
  readonly id: number;
  readonly kind: 'petal' | 'conf' | 'snow';
  readonly left: string;
  readonly color: string;
  readonly driftX: string;
  readonly duration: string;
  readonly delay: string;
}

const BDAY_COLORS = ['#d6336c', '#c0902f', '#2a9d8f', '#7a3b9c'];
const CONFETTI_COLORS = ['#d6336c', '#c0902f', '#2a9d8f', '#7a3b9c', '#e8741a'];
const SNOW_COLORS = ['#ffffff', '#e6f2ff'];
const STRIP_COUNT = 72;

/**
 * Application shell: responsive navigation drawer, seasonal wrapper, and routed content column.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, Sidebar, Topbar],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class AppShell {
  private readonly sidebarState = inject(SidebarStateService);
  private readonly destroyRef = inject(DestroyRef);
  readonly temporada = inject(TemporadaService);

  private readonly topbar = viewChild(Topbar);

  /** `true` while the sidebar renders as the icon-only rail (desktop toggle or tablet). */
  readonly collapsed = this.sidebarState.effectiveCollapsed;
  readonly isMobile = this.sidebarState.isMobile;
  readonly mobileOpen = this.sidebarState.mobileOpen;

  readonly particles = signal<readonly FloatingParticle[]>([]);
  private particleSeq = 0;
  private burstTimer: ReturnType<typeof setTimeout> | null = null;
  private lastBurstSeason: TemporadaEfectiva = 'none';

  readonly stripItems = computed<readonly StripItem[]>(() => {
    const season = this.temporada.temporadaEfectiva();
    if (season === 'none') {
      return [];
    }
    const palette =
      season === 'bday' ? BDAY_COLORS : this.temporada.config().coloresTira;
    if (palette.length === 0) {
      return [];
    }
    return Array.from({ length: STRIP_COUNT }, (_, index) => {
      const color = palette[index % palette.length];
      const holeColor =
        season === 'sep' && index % 3 === 1
          ? 'rgba(0, 0, 0, 0.18)'
          : 'rgba(255, 255, 255, 0.72)';
      return {
        index,
        color,
        holeColor,
        delay: `${((index % 7) * 0.3).toFixed(1)}s`,
      };
    });
  });

  constructor() {
    this.temporada.cargarConfiguracionGlobal();

    effect(() => {
      const season = this.temporada.temporadaEfectiva();
      const reduceMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (reduceMotion || typeof window === 'undefined') {
        this.particles.set([]);
        this.lastBurstSeason = season;
        return;
      }

      if (
        (season === 'nov' || season === 'bday' || season === 'dic') &&
        season !== this.lastBurstSeason
      ) {
        const kind = season === 'nov' ? 'petal' : season === 'dic' ? 'snow' : 'conf';
        this.triggerBurst(kind);
      } else if (season === 'none') {
        this.particles.set([]);
      }
      this.lastBurstSeason = season;
    });

    this.destroyRef.onDestroy(() => {
      if (this.burstTimer) {
        clearTimeout(this.burstTimer);
      }
    });
  }

  closeMobile(restoreFocus = false): void {
    this.sidebarState.closeMobile();
    if (restoreFocus) {
      this.topbar()?.focusMenuButton();
    }
  }

  onEscape(): void {
    if (this.isMobile() && this.mobileOpen()) {
      this.closeMobile(true);
    }
  }

  private triggerBurst(kind: 'petal' | 'conf' | 'snow'): void {
    if (this.burstTimer) {
      clearTimeout(this.burstTimer);
    }
    const count = kind === 'petal' ? 24 : kind === 'snow' ? 36 : 44;
    const list: FloatingParticle[] = Array.from({ length: count }, (_, i) => {
      this.particleSeq += 1;
      return {
        id: this.particleSeq,
        kind,
        left: `${(Math.random() * 98).toFixed(1)}vw`,
        color:
          kind === 'petal'
            ? i % 3
              ? '#e8741a'
              : '#f2a33a'
            : kind === 'snow'
              ? SNOW_COLORS[i % SNOW_COLORS.length]
              : CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        driftX: `${((Math.random() - 0.5) * 160).toFixed(0)}px`,
        duration: `${(2.8 + Math.random() * 2.8).toFixed(2)}s`,
        delay: `${(Math.random() * 1.1).toFixed(2)}s`,
      };
    });
    this.particles.set(list);
    this.burstTimer = setTimeout(() => {
      this.particles.set([]);
      this.burstTimer = null;
    }, 7000);
  }
}
