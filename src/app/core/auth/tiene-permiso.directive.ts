import {
  Directive,
  EmbeddedViewRef,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
} from '@angular/core';
import { AuthService } from './auth.service';

/**
 * Directiva estructural que renderiza el bloque únicamente cuando la sesión
 * cuenta con el permiso (o permisos) requeridos.
 *
 * Uso:
 *   `*appTienePermiso="'empleados.crear'"`
 *   `*appTienePermiso="['comunicados.autorizar', 'comunicados.enviar']"`
 *   `*appTienePermiso="['empleados.editar', 'empleados.ver']; modo: 'all'"`
 */
@Directive({
  selector: '[appTienePermiso]',
})
export class TienePermisoDirective {
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly auth = inject(AuthService);

  readonly appTienePermiso = input.required<string | readonly string[]>();
  readonly appTienePermisoModo = input<'any' | 'all'>('any');

  private viewRef: EmbeddedViewRef<unknown> | null = null;

  constructor() {
    effect(() => {
      const requeridos = this.appTienePermiso();
      const lista = Array.isArray(requeridos) ? requeridos : [requeridos];
      const modo = this.appTienePermisoModo();
      const permitido =
        lista.length === 0
          ? true
          : modo === 'all'
            ? this.auth.tieneTodosLosPermisos(lista)
            : this.auth.tieneAlgunPermiso(lista);

      if (permitido && this.viewRef === null) {
        this.viewRef = this.viewContainer.createEmbeddedView(this.templateRef);
      } else if (!permitido && this.viewRef !== null) {
        this.viewContainer.clear();
        this.viewRef = null;
      }
    });
  }
}
