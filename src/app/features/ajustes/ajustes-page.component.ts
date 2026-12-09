import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { NotificacionesService } from '../../core/mensajeria/notificaciones.service';
import { TemporadaId, TemporadaService } from '../../core/theme/temporada.service';
import { Theme, ThemeService } from '../../core/theme/theme.service';

/**
 * Spanish copy for each theme id. The ids are the contract with
 * `ThemeService`; the labels are only what the screen shows.
 */
const THEME_LABELS: Record<Theme, string> = {
  guinda: 'Guinda',
  light: 'Claro',
  dark: 'Oscuro',
  verde: 'Verde militar',
};

/** One line per theme so the choice is not made on a colour swatch alone. */
const THEME_HINTS: Record<Theme, string> = {
  guinda: 'Fondo guinda institucional, texto blanco y acentos dorados.',
  light: 'Fondo blanco y texto guinda profundo. El más legible con mucha luz.',
  dark: 'Fondo casi negro y acento dorado. El más descansado con poca luz.',
  verde: 'Fondo crema, navegación verde militar y texto grafito. Sobrio y de bajo contraste visual.',
};

/**
 * Appearance settings, reachable at `/ajustes`.
 *
 * The screen owns no colour of its own: every value it shows is a token, and
 * the previews of the four themes are rendered by scoping the target theme
 * onto the preview element. The theme files key their declarations off
 * `[data-theme='…']`, an attribute selector that matches any element, so a
 * preview can resolve the tokens of a theme that is not the active one without
 * duplicating a single value here.
 */
@Component({
  selector: 'app-ajustes-page',
  templateUrl: './ajustes-page.component.html',
  styleUrl: './ajustes-page.component.scss',
})
export class AjustesPage {
  private readonly themeService = inject(ThemeService);
  private readonly auth = inject(AuthService);
  readonly notificaciones = inject(NotificacionesService);
  readonly temporada = inject(TemporadaService);

  readonly esSuperAdmin = computed(() => this.auth.sesion()?.rol === 'SUPER_ADMIN');

  readonly estadoPermisoTexto = computed(() => {
    switch (this.notificaciones.permisoSO()) {
      case 'granted':
        return this.notificaciones.notificacionesActivas()
          ? 'Activadas en este navegador'
          : 'Permiso concedido (pausadas)';
      case 'denied':
        return 'Bloqueadas en el navegador';
      case 'unsupported':
        return 'No compatibles con este navegador';
      default:
        return 'Pendientes de autorización';
    }
  });

  /** Active theme. */
  readonly theme = this.themeService.theme;

  /** The four interchangeable themes, in the order they are presented. */
  readonly themes = this.themeService.themes;

  /** Visible label of the active theme, for the status line. */
  readonly activeLabel = computed(() => THEME_LABELS[this.theme()]);

  /** Applies the theme as soon as a card is pressed; there is no save step. */
  select(theme: Theme): void {
    this.themeService.setTheme(theme);
  }

  label(theme: Theme): string {
    return THEME_LABELS[theme];
  }

  hint(theme: Theme): string {
    return THEME_HINTS[theme];
  }

  toggleDecoracion(): void {
    this.temporada.setDecoracionActiva(!this.temporada.decoracionActiva());
  }

  toggleDecoracionGlobal(): void {
    this.temporada.setDecoracionGlobalActiva(!this.temporada.decoracionGlobalActiva());
  }

  seleccionarPreviewTemporada(id: TemporadaId | null): void {
    this.temporada.setPreviewTemporada(id);
  }

  toggleCumpleanosPreview(): void {
    this.temporada.setCumpleanosPreview(!this.temporada.cumpleanosPreview());
  }
}
