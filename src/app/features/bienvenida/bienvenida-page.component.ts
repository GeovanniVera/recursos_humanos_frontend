import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MensajeriaService } from '../../core/mensajeria/mensajeria.service';
import { TemporadaService } from '../../core/theme/temporada.service';
import { roleLabel } from '../../layout/sidebar/role-label';
import { ButtonSoundDirective } from '../../shared/ui/button-sound/button-sound.directive';

interface AccesoRapido {
  readonly titulo: string;
  readonly descripcion: string;
  readonly ruta: string;
  readonly permisos: readonly string[];
  readonly badge?: () => number;
}

/**
 * Página inicial del sistema: bienvenida personalizada, ambiente de temporada
 * y accesos rápidos filtrados por los permisos de la sesión.
 */
@Component({
  selector: 'app-bienvenida-page',
  imports: [RouterLink, ButtonSoundDirective],
  templateUrl: './bienvenida-page.component.html',
  styleUrl: './bienvenida-page.component.scss',
})
export class BienvenidaPage {
  private readonly auth = inject(AuthService);
  private readonly mensajeria = inject(MensajeriaService);
  readonly temporada = inject(TemporadaService);

  readonly calaveritaIndex = signal(0);

  readonly userName = computed(() => this.auth.sesion()?.nombre?.trim() || 'Equipo UTN');
  readonly roleText = computed(() => roleLabel(this.auth.sesion()?.rol ?? null));

  readonly pendientesCount = computed(() => this.mensajeria.conteos().pendientes);
  readonly borradoresCount = computed(() => this.mensajeria.conteos().borradores);

  readonly calaveritaActual = computed(() => {
    const verses = this.temporada.config().calaveritas;
    if (verses.length === 0) {
      return '';
    }
    return verses[this.calaveritaIndex() % verses.length];
  });

  private readonly todosLosAccesos: readonly AccesoRapido[] = [
    {
      titulo: 'Panel general',
      descripcion: 'Indicadores ejecutivos y resumen diario.',
      ruta: '/',
      permisos: ['dashboard.ver'],
    },
    {
      titulo: 'Empleados',
      descripcion: 'Padrón, altas, fichas y movimientos.',
      ruta: '/empleados',
      permisos: ['empleados.ver'],
    },
    {
      titulo: 'Semáforo de documentos',
      descripcion: 'Vigencias y expedientes por completar.',
      ruta: '/semaforo-documentos',
      permisos: ['empleados.ver'],
    },
    {
      titulo: 'Correos masivos',
      descripcion: 'Redactar y programar comunicados.',
      ruta: '/mensajeria',
      permisos: ['comunicados.crear'],
    },
    {
      titulo: 'Autorizaciones',
      descripcion: 'Bandeja de comunicados por aprobar.',
      ruta: '/mensajeria/autorizaciones',
      permisos: ['comunicados.autorizar'],
      badge: () => this.pendientesCount(),
    },
    {
      titulo: 'Borradores',
      descripcion: 'Comunicados guardados en edición.',
      ruta: '/mensajeria/borradores',
      permisos: ['comunicados.crear'],
      badge: () => this.borradoresCount(),
    },
    {
      titulo: 'Justificaciones',
      descripcion: 'Revisión de incidencias del personal.',
      ruta: '/operacion/justificaciones',
      permisos: ['justificaciones.ver', 'justificaciones.gestionar'],
    },
    {
      titulo: 'Días Económicos',
      descripcion: 'Solicitudes y seguimiento de permisos.',
      ruta: '/operacion/dias-economicos',
      permisos: ['dias_economicos.ver', 'dias_economicos.gestionar'],
    },
  ];

  readonly accesosPermitidos = computed(() =>
    this.todosLosAccesos.filter((item) =>
      item.permisos.some((permiso) => this.auth.tienePermiso(permiso)),
    ),
  );

  siguienteCalaverita(): void {
    this.calaveritaIndex.update((n) => n + 1);
  }
}
