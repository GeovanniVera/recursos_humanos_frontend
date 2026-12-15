import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  WritableSignal,
  afterNextRender,
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { SidebarStateService } from '../../core/layout/sidebar-state.service';
import { MensajeriaService } from '../../core/mensajeria/mensajeria.service';
import { NotificacionesService } from '../../core/mensajeria/notificaciones.service';
import { BrandLogos } from '../../shared/ui/brand-logos/brand-logos.component';
import { ButtonSoundDirective } from '../../shared/ui/button-sound/button-sound.directive';
import { SidebarCredentialCard } from './credential-card/credential-card.component';
import { roleLabel } from './role-label';

/**
 * Main navigation drawer.
 *
 * Renders in three responsive modes driven by `SidebarStateService`:
 * - Desktop (`>= 1024px`): full drawer or user-toggled 76px icon rail.
 * - Tablet (`768px–1023px`): auto-collapsed 76px icon rail (`effectiveCollapsed`)
 *   preserving desktop `localStorage` preference.
 * - Mobile (`<= 767px`): full-label off-canvas drawer controlled by `mobileOpen`.
 *
 * The drawer is drawn as an object on the page: a sheet clipped to the canvas,
 * with the credential card of the session at its foot. Every surface, line and
 * ink is a themed role of the system, so the sheet answers `guinda`, `light` and
 * `dark` the way the rest of the shell does; only the structure and the
 * typewriter voice are fixed.
 */
interface PillGroupState {
  top: WritableSignal<number>;
  left: WritableSignal<number>;
  width: WritableSignal<number>;
  height: WritableSignal<number>;
  visible: WritableSignal<boolean>;
  timer: ReturnType<typeof setTimeout> | null;
  hasAnimatedOnce: boolean;
}

export interface RailTooltipState {
  key: string;
  text: string;
  top: number;
  left: number;
}

export type GrupoSubmenuId =
  | 'personal'
  | 'comunicados'
  | 'solicitudes'
  | 'normatividad'
  | 'seguridad';

const PREFIJOS_POR_GRUPO: Record<GrupoSubmenuId, readonly string[]> = {
  personal: ['/empleados', '/semaforo-documentos'],
  comunicados: ['/mensajeria'],
  solicitudes: ['/operacion/justificaciones', '/operacion/dias-economicos'],
  normatividad: ['/admin/catalogos', '/admin/reglas-rit', '/admin/reglas-dias-economicos'],
  seguridad: ['/bitacora', '/admin/usuarios'],
};

function coincideGrupo(url: string, id: GrupoSubmenuId): boolean {
  return PREFIJOS_POR_GRUPO[id].some((prefijo) => url.startsWith(prefijo));
}

@Component({
  selector: 'app-sidebar',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    BrandLogos,
    ButtonSoundDirective,
    SidebarCredentialCard,
  ],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  host: {
    class: 'enter-drawer',
    '[class.is-collapsed]': 'collapsed()',
    '[class.is-mobile-open]': 'mobileOpen()',
    '(transitionend)': 'onHostTransitionEnd($event)',
    '(mouseover)': 'onHostMouseOver($event)',
    '(mouseout)': 'onHostMouseOut($event)',
    '(focusin)': 'onHostFocusIn($event)',
    '(focusout)': 'onHostFocusOut($event)',
    '(keydown.escape)': 'onEscape()',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown)': 'onDocumentKeydown($event)',
  },
})
export class Sidebar {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly sidebarState = inject(SidebarStateService);
  private readonly mensajeria = inject(MensajeriaService);
  private readonly notificaciones = inject(NotificacionesService);
  private readonly elementRef = inject(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  private readonly mobileCloseButton = viewChild<ElementRef<HTMLButtonElement>>('mobileCloseBtn');

  /** Emitted when the user presses the mobile drawer close button. */
  readonly mobileClose = output<void>();

  /** Effective rail state: true on tablet or when collapsed on desktop. */
  readonly collapsed = this.sidebarState.effectiveCollapsed;
  readonly isTablet = this.sidebarState.isTablet;
  readonly isMobile = this.sidebarState.isMobile;
  readonly mobileOpen = this.sidebarState.mobileOpen;

  /** Sliding pill indicator coordinates and visibility (`nav`). */
  readonly pillTop = signal(0);
  readonly pillLeft = signal(0);
  readonly pillWidth = signal(0);
  readonly pillHeight = signal(44);
  readonly pillVisible = signal(false);

  /** Accessible tooltip state shown next to the 76px collapsed rail. */
  readonly railTooltip = signal<RailTooltipState | null>(null);

  /** Submenús abiertos en modo expandido. */
  readonly openGroups = signal<Record<GrupoSubmenuId, boolean>>({
    personal: coincideGrupo(this.router.url, 'personal'),
    comunicados: coincideGrupo(this.router.url, 'comunicados'),
    solicitudes: coincideGrupo(this.router.url, 'solicitudes'),
    normatividad: coincideGrupo(this.router.url, 'normatividad'),
    seguridad: coincideGrupo(this.router.url, 'seguridad'),
  });

  /** Submenú flotante activo cuando el sidebar está colapsado en rail. */
  readonly railSubmenu = signal<{ id: GrupoSubmenuId; top: number; left: number } | null>(null);

  /** Contadores para mostrar en los enlaces de Autorizaciones y Borradores. */
  readonly pendientesCount = computed(() => this.mensajeria.conteos().pendientes);
  readonly borradoresCount = computed(() => this.mensajeria.conteos().borradores);

  private readonly navPillGroup: PillGroupState = {
    top: this.pillTop,
    left: this.pillLeft,
    width: this.pillWidth,
    height: this.pillHeight,
    visible: this.pillVisible,
    timer: null,
    hasAnimatedOnce: false,
  };

  private scheduleTimer: ReturnType<typeof setTimeout> | null = null;
  private focusTimer: ReturnType<typeof setTimeout> | null = null;
  private hoverTarget: HTMLElement | null = null;
  private focusTarget: HTMLElement | null = null;
  private lastSessionUserId: number | null = null;

  constructor() {
    effect(() => {
      const sesion = this.auth.sesion();
      if (!sesion) {
        this.lastSessionUserId = null;
        this.mensajeria.limpiarConteos();
        this.notificaciones.detener();
        return;
      }
      if (this.lastSessionUserId !== sesion.usuario_id) {
        this.lastSessionUserId = sesion.usuario_id;
        this.mensajeria.refrescarConteos();
        if (this.puedeRecibirAlertasComunicados()) {
          this.notificaciones.iniciar(sesion.usuario_id);
        } else {
          this.notificaciones.detener();
        }
      }
    });
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        const url = event.urlAfterRedirects;
        this.openGroups.update((prev) => {
          const next = { ...prev };
          let changed = false;
          for (const id of Object.keys(PREFIJOS_POR_GRUPO) as GrupoSubmenuId[]) {
            if (coincideGrupo(url, id) && !next[id]) {
              next[id] = true;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
        this.railSubmenu.set(null);
        if (this.isMobile() && this.mobileOpen()) {
          this.sidebarState.closeMobile();
        }
        this.schedulePillUpdate(false);
      });

    // Recalculate indicator geometry immediately whenever sidebar width/mode
    // changes, and dismiss the rail tooltip once expanded or on mobile.
    effect(() => {
      const isRail = this.collapsed() && !this.isMobile();
      this.mobileOpen();
      this.openGroups();
      if (!isRail) {
        this.hideTooltip();
        this.railSubmenu.set(null);
      }
      this.schedulePillUpdate(true);
    });

    // Move focus inside the mobile drawer once opened so keyboard users enter the menu.
    effect(() => {
      if (this.isMobile() && this.mobileOpen()) {
        if (this.focusTimer !== null) {
          clearTimeout(this.focusTimer);
        }
        this.focusTimer = setTimeout(() => {
          this.mobileCloseButton()?.nativeElement.focus();
          this.focusTimer = null;
        }, 0);
      }
    });

    afterNextRender(() => {
      this.syncPillPosition(true);
      this.setupResizeObserver();
    });

    this.destroyRef.onDestroy(() => {
      this.clearTimers();
    });
  }

  /** Display name from the session, or a neutral placeholder before it loads. */
  readonly userName = computed(() => this.auth.sesion()?.nombre ?? 'Nombre Apellido');

  /**
   * Role code from the session, or the neutral placeholder before it loads.
   * The placeholder is a known code, so it is read as a role and not as a word.
   */
  readonly userRole = computed(() => this.auth.sesion()?.rol ?? 'ADMIN');

  /** Readable label of the role. The raw code is a wire format, not a name. */
  readonly roleText = computed(() => roleLabel(this.userRole()));

  readonly puedeVerDashboard = computed(() => this.auth.tienePermiso('dashboard.ver'));

  readonly puedeVerEmpleados = computed(() => this.auth.tienePermiso('empleados.ver'));

  readonly puedeVerSemaforo = computed(() => this.auth.tienePermiso('empleados.ver_semaforo'));

  readonly puedeCrearComunicados = computed(() =>
    this.auth.tieneAlgunPermiso(['comunicados.crear', 'comunicados.ver']),
  );

  readonly puedeAutorizarComunicados = computed(() =>
    this.auth.tieneAlgunPermiso(['comunicados.autorizar', 'comunicados.enviar']),
  );

  readonly puedeVerHistorialComunicados = computed(() =>
    this.auth.tienePermiso('comunicados.ver'),
  );

  readonly puedeVerComunicados = computed(
    () =>
      this.puedeCrearComunicados() ||
      this.puedeAutorizarComunicados() ||
      this.puedeVerHistorialComunicados(),
  );

  readonly puedeVerCatalogos = computed(() => this.auth.tienePermiso('catalogos.ver'));

  readonly puedeVerBitacora = computed(() => this.auth.tienePermiso('bitacora.consultar'));

  readonly puedeGestionarUsuarios = computed(() =>
    this.auth.tieneAlgunPermiso(['usuarios.ver', 'roles.gestionar']),
  );

  readonly puedeVerReglas = computed(() => this.auth.tienePermiso('reglas.ver'));

  readonly puedeVerJustificacionesRh = computed(() =>
    this.auth.tienePermiso('justificaciones.ver'),
  );

  readonly puedeVerDiasEconomicosRh = computed(() =>
    this.auth.tienePermiso('dias_economicos.ver'),
  );

  readonly puedeVerPersonal = computed(
    () => this.puedeVerEmpleados() || this.puedeVerSemaforo(),
  );

  readonly puedeVerSolicitudes = computed(
    () => this.puedeVerJustificacionesRh() || this.puedeVerDiasEconomicosRh(),
  );

  readonly puedeVerNormatividad = computed(
    () => this.puedeVerCatalogos() || this.puedeVerReglas(),
  );

  readonly puedeVerSeguridad = computed(
    () => this.puedeVerBitacora() || this.puedeGestionarUsuarios(),
  );

  private puedeRecibirAlertasComunicados(): boolean {
    return this.auth.tieneAlgunPermiso([
      'comunicados.ver',
      'comunicados.autorizar',
      'comunicados.enviar',
    ]);
  }

  /** Two initials for the avatar; `NA` while the session is not loaded. */
  readonly initials = computed(() => {
    const name = this.auth.sesion()?.nombre?.trim();
    if (!name) {
      return 'NA';
    }
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  });

  /** Flips the drawer between the full width and the rail on desktop. */
  toggleCollapsed(): void {
    this.sidebarState.toggle();
    this.schedulePillUpdate(true);
  }

  /**
   * `Ctrl+B` / `Cmd+B` flips the drawer, the way an editor toggles its side
   * panel.
   *
   * The letter is only a shortcut where nobody is typing: inside a field, or a
   * `contenteditable`, the keystroke belongs to the person. The mobile drawer
   * owns the screen while it is open, and the tablet rail has no visible
   * control to explain what the shortcut did, so neither of those toggles
   * either.
   */
  onDocumentKeydown(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) {
      return;
    }
    if (event.key.toLowerCase() !== 'b' || event.defaultPrevented) {
      return;
    }
    if (this.isTypingTarget(event.target) || this.isTablet()) {
      return;
    }
    if (this.isMobile() && this.mobileOpen()) {
      return;
    }
    event.preventDefault();
    this.toggleCollapsed();
  }

  /** Requests closing the mobile off-canvas drawer and restoring trigger focus. */
  requestMobileClose(): void {
    this.mobileClose.emit();
  }

  /** `Escape` on the drawer: the tooltip leaves with it. */
  onEscape(): void {
    this.hideTooltip();
    this.railSubmenu.set(null);
  }

  onDocumentClick(event: MouseEvent): void {
    if (this.railSubmenu() === null) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target && (this.elementRef.nativeElement as HTMLElement).contains(target)) {
      return;
    }
    this.railSubmenu.set(null);
  }

  isGrupoOpen(id: GrupoSubmenuId): boolean {
    return this.openGroups()[id];
  }

  isGrupoRoute(id: GrupoSubmenuId): boolean {
    return coincideGrupo(this.router.url, id);
  }

  railSubmenuPara(id: GrupoSubmenuId): { top: number; left: number } | null {
    const actual = this.railSubmenu();
    return actual && actual.id === id ? { top: actual.top, left: actual.left } : null;
  }

  toggleGrupo(id: GrupoSubmenuId, event: MouseEvent): void {
    event.stopPropagation();
    if (this.isRailMode()) {
      const actual = this.railSubmenu();
      if (actual?.id === id) {
        this.railSubmenu.set(null);
        return;
      }
      const btn = event.currentTarget as HTMLElement | null;
      const hostEl = this.elementRef.nativeElement as HTMLElement;
      if (!btn) {
        return;
      }
      const hostRect = hostEl.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const railWidth = hostRect.width > 0 ? hostRect.width : 76;
      const rightEdge = hostRect.right > 0 ? hostRect.right : railWidth;
      this.hideTooltip();
      this.railSubmenu.set({
        id,
        top: btnRect.top,
        left: rightEdge + 10,
      });
      return;
    }

    this.openGroups.update((prev) => ({ ...prev, [id]: !prev[id] }));
    this.schedulePillUpdate(false);
  }

  onNuevoCorreoClick(): void {
    this.mensajeria.solicitarNuevoCorreo();
  }

  /** Captures clicks on nav items to trigger pill animation and auto-close mobile drawer. */
  onNavClick(event: MouseEvent): void {
    this.handleGroupClick(event, '#sidebar-nav', this.navPillGroup);
  }

  onNavScroll(): void {
    if (this.hoverTarget !== null || this.focusTarget !== null) {
      this.hideTooltip();
    }
  }

  onHostMouseOver(event: MouseEvent): void {
    if (!this.isRailMode()) {
      return;
    }
    const item = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-tooltip-key]');
    if (!item || item === this.hoverTarget) {
      return;
    }
    this.hoverTarget = item;
    this.showTooltipFor(item);
  }

  onHostMouseOut(event: MouseEvent): void {
    if (this.hoverTarget === null) {
      return;
    }
    const related = event.relatedTarget as Node | null;
    if (related !== null && this.hoverTarget.contains(related)) {
      return;
    }
    this.hoverTarget = null;
    if (this.focusTarget !== null && this.isRailMode()) {
      this.showTooltipFor(this.focusTarget);
    } else {
      this.railTooltip.set(null);
    }
  }

  onHostFocusIn(event: FocusEvent): void {
    if (!this.isRailMode()) {
      return;
    }
    const item = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-tooltip-key]');
    if (!item || !this.isFocusVisible(item)) {
      return;
    }
    this.focusTarget = item;
    this.showTooltipFor(item);
  }

  onHostFocusOut(event: FocusEvent): void {
    if (this.focusTarget === null) {
      return;
    }
    const related = event.relatedTarget as Node | null;
    if (related !== null && this.focusTarget.contains(related)) {
      return;
    }
    this.focusTarget = null;
    if (this.hoverTarget !== null && this.isRailMode()) {
      this.showTooltipFor(this.hoverTarget);
    } else {
      this.railTooltip.set(null);
    }
  }

  hideTooltip(): void {
    this.hoverTarget = null;
    this.focusTarget = null;
    this.railTooltip.set(null);
  }

  protected tooltipFor(key: string): string | null {
    return this.isRailMode() && this.railTooltip()?.key === key ? 'sidebar-rail-tooltip' : null;
  }

  onHostTransitionEnd(event: TransitionEvent): void {
    if (
      event.target === this.elementRef.nativeElement &&
      (event.propertyName === 'width' || event.propertyName === 'transform')
    ) {
      this.syncPillPosition(true);
    }
  }

  private handleGroupClick(
    event: MouseEvent,
    containerSelector: string,
    group: PillGroupState,
  ): void {
    const target = (event.target as HTMLElement).closest<HTMLElement>('.item');
    if (target && !target.classList.contains('is-branch')) {
      const container = (this.elementRef.nativeElement as HTMLElement).querySelector<HTMLElement>(
        containerSelector,
      );
      if (container !== null) {
        this.animatePillToElement(group, container, target);
      }
    }
    if (this.isMobile() && this.mobileOpen()) {
      this.sidebarState.closeMobile();
    }
  }

  private isRailMode(): boolean {
    return this.collapsed() && !this.isMobile();
  }

  /** `true` when the keystroke belongs to a field the person is typing into. */
  private isTypingTarget(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;
    if (element === null || typeof element.closest !== 'function') {
      return false;
    }
    if (element.isContentEditable) {
      return true;
    }
    return element.closest('input, textarea, select, [contenteditable]') !== null;
  }

  private isFocusVisible(element: HTMLElement): boolean {
    try {
      return element.matches(':focus-visible');
    } catch {
      return true;
    }
  }

  private showTooltipFor(item: HTMLElement): void {
    const key = item.getAttribute('data-tooltip-key') ?? '';
    const text =
      item.getAttribute('aria-label')?.trim() ||
      item.getAttribute('title')?.trim() ||
      item.querySelector('.item-label')?.textContent?.trim() ||
      '';
    if (!key || !text) {
      return;
    }

    const hostEl = this.elementRef.nativeElement as HTMLElement;
    const hostRect = hostEl.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const railWidth = hostRect.width > 0 ? hostRect.width : 76;

    this.railTooltip.set({
      key,
      text,
      top: itemRect.top - hostRect.top + itemRect.height / 2,
      left: railWidth + 10,
    });
  }

  private clearTimers(): void {
    this.clearPillTimer(this.navPillGroup);
    if (this.scheduleTimer !== null) {
      clearTimeout(this.scheduleTimer);
      this.scheduleTimer = null;
    }
    if (this.focusTimer !== null) {
      clearTimeout(this.focusTimer);
      this.focusTimer = null;
    }
  }

  private clearPillTimer(group: PillGroupState): void {
    if (group.timer !== null) {
      clearTimeout(group.timer);
      group.timer = null;
    }
  }

  private setupResizeObserver(): void {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const hostEl = this.elementRef.nativeElement as HTMLElement;
    const navEl = hostEl.querySelector<HTMLElement>('#sidebar-nav');
    if (!navEl) {
      return;
    }
    const observer = new ResizeObserver(() => {
      this.syncPillPosition(true);
    });
    observer.observe(navEl);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  private schedulePillUpdate(immediate: boolean): void {
    if (typeof window === 'undefined') {
      return;
    }
    if (this.scheduleTimer !== null) {
      clearTimeout(this.scheduleTimer);
      this.scheduleTimer = null;
    }
    // Allow Angular's RouterLinkActive and `@if` blocks to update DOM geometry first.
    this.scheduleTimer = setTimeout(() => {
      this.scheduleTimer = null;
      this.syncPillPosition(immediate);
    }, 20);
  }

  private animatePillToElement(
    group: PillGroupState,
    containerEl: HTMLElement,
    itemEl: HTMLElement,
  ): void {
    const containerRect = containerEl.getBoundingClientRect();
    const itemRect = itemEl.getBoundingClientRect();

    const targetTop = itemRect.top - containerRect.top + containerEl.scrollTop;
    const targetLeft = itemRect.left - containerRect.left + containerEl.scrollLeft;
    const targetWidth = itemRect.width;
    const targetHeight = itemRect.height;

    const prevTop = group.top();
    const prevHeight = group.height();

    if (!group.visible() || !group.hasAnimatedOnce) {
      group.top.set(targetTop);
      group.left.set(targetLeft);
      group.width.set(targetWidth);
      group.height.set(targetHeight);
      group.visible.set(true);
      group.hasAnimatedOnce = true;
      return;
    }

    if (
      Math.abs(prevTop - targetTop) < 1 &&
      Math.abs(prevHeight - targetHeight) < 1 &&
      Math.abs(group.left() - targetLeft) < 1 &&
      Math.abs(group.width() - targetWidth) < 1
    ) {
      return;
    }

    this.clearPillTimer(group);

    const minTop = Math.min(prevTop, targetTop);
    const maxBottom = Math.max(prevTop + prevHeight, targetTop + targetHeight);
    const bridgeHeight = maxBottom - minTop;

    // Step 1: Stretch connecting both items
    group.top.set(minTop);
    group.height.set(bridgeHeight);
    group.left.set(targetLeft);
    group.width.set(targetWidth);

    // Step 2: Contract to destination item
    group.timer = setTimeout(() => {
      group.top.set(targetTop);
      group.height.set(targetHeight);
      group.timer = null;
    }, 130);
  }

  private syncPillPosition(immediate: boolean): void {
    this.syncPillGroup(this.navPillGroup, '#sidebar-nav', immediate);
  }

  private syncPillGroup(
    group: PillGroupState,
    containerSelector: string,
    immediate: boolean,
  ): void {
    const hostEl = this.elementRef.nativeElement as HTMLElement;
    const containerEl = hostEl.querySelector<HTMLElement>(containerSelector);
    if (!containerEl) {
      return;
    }

    const activeItem = containerEl.querySelector<HTMLElement>('.item.is-active');
    if (!activeItem) {
      this.clearPillTimer(group);
      group.visible.set(false);
      return;
    }

    if (immediate) {
      this.clearPillTimer(group);
      const containerRect = containerEl.getBoundingClientRect();
      const itemRect = activeItem.getBoundingClientRect();

      group.top.set(itemRect.top - containerRect.top + containerEl.scrollTop);
      group.left.set(itemRect.left - containerRect.left + containerEl.scrollLeft);
      group.width.set(itemRect.width);
      group.height.set(itemRect.height);
      group.visible.set(true);
      group.hasAnimatedOnce = true;
      return;
    }

    this.animatePillToElement(group, containerEl, activeItem);
  }

  /**
   * Destroys the session and ejects the user.
   *
   * The navigation sits in `finalize`, not in `next`: `AuthService` already
   * clears the local state whatever the backend answers, so a failed logout
   * must still leave the user on the login screen instead of keeping them in a
   * shell they no longer have credentials for.
   */
  cerrarSesion(): void {
    this.sidebarState.closeMobile();
    this.auth
      .cerrarSesion()
      .pipe(finalize(() => void this.router.navigate(['/login'])))
      // A rejected logout needs no message here: the exit already happened.
      .subscribe({ error: () => undefined });
  }
}
