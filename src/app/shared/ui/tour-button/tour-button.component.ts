import { Component, input, output } from '@angular/core';
import { ButtonSoundDirective } from '../button-sound/button-sound.directive';

/**
 * Botón circular compacto con icono de foco y tooltip para lanzar la guía
 * interactiva del módulo actual.
 */
@Component({
  selector: 'app-tour-button',
  imports: [ButtonSoundDirective],
  template: `
    <button
      type="button"
      class="tour-trigger"
      appButtonSound="hi75-soft"
      [attr.aria-label]="label()"
      [attr.title]="label()"
      [attr.data-tooltip]="label()"
      (click)="tourClick.emit()"
    >
      <svg
        class="tour-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path
          d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"
        />
      </svg>
    </button>
  `,
  styles: `
    .tour-trigger {
      position: relative;
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border: var(--border-width) solid var(--color-border-default);
      border-radius: var(--radius-pill);
      background: var(--bg-card);
      color: var(--color-text-overline);
      cursor: pointer;
      transition:
        background-color var(--motion-fast) var(--motion-ease),
        border-color var(--motion-fast) var(--motion-ease),
        transform var(--motion-fast) var(--motion-ease);
    }

    .tour-trigger:hover,
    .tour-trigger:focus-visible {
      background: var(--bg-subtle);
      border-color: var(--accent-gold);
      transform: translateY(var(--button-hover-lift));
    }

    .tour-trigger::after {
      content: attr(data-tooltip);
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      z-index: 20;
      padding: var(--space-1) var(--space-2);
      border: var(--border-width) solid var(--color-border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-card);
      color: var(--color-text-primary);
      box-shadow: var(--shadow-sm);
      font: var(--text-label);
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transition: opacity var(--motion-fast) var(--motion-ease);
    }

    .tour-trigger:hover::after,
    .tour-trigger:focus-visible::after {
      opacity: 1;
    }

    .tour-icon {
      width: 18px;
      height: 18px;
    }
  `,
})
export class TourButton {
  readonly label = input('Guía interactiva');
  readonly tourClick = output<void>();
}
