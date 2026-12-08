import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import {
  ConteosJustificacionesRh,
  JustificacionRhItem,
} from '../../../core/justificaciones/justificaciones-rh.models';
import { JustificacionesRhService } from '../../../core/justificaciones/justificaciones-rh.service';
import { AlertBanner } from '../../../shared/ui/alert-banner/alert-banner.component';
import { Button } from '../../../shared/ui/button/button.component';
import { ComprobanteQrModal } from '../../../shared/ui/comprobante-qr/comprobante-qr-modal.component';
import {
  DataTable,
  TableColumn,
  TableDensity,
  TableRow,
} from '../../../shared/ui/data-table/data-table.component';
import { Drawer } from '../../../shared/ui/drawer/drawer.component';
import { Pagination } from '../../../shared/ui/pagination/pagination.component';
import { RowFlag, RowFlagTone } from '../../../shared/ui/row-flag/row-flag.component';
import { RowLink } from '../../../shared/ui/row-link/row-link.component';
import { StatusPill, StatusPillTone } from '../../../shared/ui/status-pill/status-pill.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';

@Component({
  selector: 'app-rh-justificaciones-page',
  imports: [
    FormsModule,
    AlertBanner,
    Button,
    ComprobanteQrModal,
    DataTable,
    Drawer,
    Pagination,
    RowFlag,
    RowLink,
    StatusPill,
  ],
  templateUrl: './rh-justificaciones-page.component.html',
  styleUrl: './rh-justificaciones-page.component.scss',
})
export class RhJustificacionesPage implements OnInit {
  private readonly service = inject(JustificacionesRhService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly items = signal<JustificacionRhItem[]>([]);
  readonly conteos = signal<ConteosJustificacionesRh>({
    todas: 0,
    pendiente: 0,
    aprobada: 0,
    rechazada: 0,
    cancelada: 0,
  });

  readonly paginaActual = signal(1);
  readonly totalPaginas = signal(1);
  readonly porPagina = signal(15);
  readonly totalRegistros = signal(0);
  readonly densidad = signal<TableDensity>('standard');

  readonly densidades: readonly { id: TableDensity; label: string }[] = [
    { id: 'comfortable', label: 'Cómoda' },
    { id: 'standard', label: 'Normal' },
    { id: 'compact', label: 'Compacta' },
  ];
  readonly tamanosPagina: readonly number[] = [10, 15, 25, 50];

  readonly columnas: readonly TableColumn[] = [
    { key: 'folio', header: 'Folio' },
    { key: 'trabajador', header: 'Trabajador' },
    { key: 'incidencia', header: 'Incidencia / Motivo' },
    { key: 'fecha_incidencia', header: 'Fecha' },
    { key: 'entrega_fisica', header: 'Cotejo físico' },
    { key: 'estado', header: 'Estado' },
  ];

  readonly filtroEstado = signal('todas');
  readonly filtroCategoria = signal('');
  readonly filtroIncidencia = signal('');
  readonly filtroFecha = signal('');
  readonly filtroBusqueda = signal('');

  readonly seleccionada = signal<JustificacionRhItem | null>(null);
  readonly accionPendiente = signal<'rechazar' | 'cancelar' | null>(null);
  readonly observacionesInput = signal('');
  readonly resolving = signal(false);
  readonly qrOpen = signal(false);
  readonly qrTramiteId = signal<number | null>(null);

  readonly puedeResolver = computed(() => {
    if ((this.auth.permisos?.().size ?? 0) > 0) {
      return this.auth.tienePermiso('justificaciones.resolver');
    }
    const rol = this.auth.rol();
    return rol === 'ADMIN' || rol === 'SUPER_ADMIN' || rol === 'SISTEMAS';
  });

  readonly filas = computed<readonly TableRow[]>(() =>
    this.items().map((item) => ({
      ...item,
      trabajador: item.empleado?.nombre ?? 'Sin nombre',
      incidencia: `${item.tipo_incidencia} · ${item.motivo}`,
      entrega_fisica: item.entrega_fisica_confirmada ? 'Confirmada' : 'Pendiente',
    })),
  );

  readonly rangoTexto = computed(() => {
    const total = this.totalRegistros();
    if (total === 0) return '0 resultados';
    const desde = (this.paginaActual() - 1) * this.porPagina() + 1;
    const hasta = Math.min(total, this.paginaActual() * this.porPagina());
    return `Mostrando ${desde}–${hasta} de ${total}`;
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(page = this.paginaActual()): void {
    this.loading.set(true);
    this.error.set(null);

    this.service
      .listar({
        estado: this.filtroEstado(),
        categoria: this.filtroCategoria(),
        tipo_incidencia: this.filtroIncidencia(),
        fecha: this.filtroFecha(),
        q: this.filtroBusqueda().trim(),
        page,
        per_page: this.porPagina(),
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.items.set(res.data);
          this.conteos.set(res.meta.conteos);
          this.paginaActual.set(res.meta.current_page);
          this.totalPaginas.set(Math.max(1, res.meta.last_page));
          this.totalRegistros.set(res.meta.total);
        },
        error: (err: HttpErrorResponse) => {
          this.error.set(err.error?.message ?? 'No se pudo cargar la bandeja de justificaciones.');
        },
      });
  }

  seleccionarEstado(estado: string): void {
    this.filtroEstado.set(estado);
    this.cargar(1);
  }

  cambiarTamanoPagina(size: number): void {
    this.porPagina.set(size);
    this.cargar(1);
  }

  abrirDrawer(row: TableRow): void {
    const item = this.items().find((i) => i.id === row['id']) ?? (row as unknown as JustificacionRhItem);
    this.seleccionada.set(item);
    this.accionPendiente.set(null);
    this.observacionesInput.set('');
  }

  abrirDesdeEnlace(event: Event, row: TableRow): void {
    event.stopPropagation();
    this.abrirDrawer(row);
  }

  cerrarDrawer(): void {
    this.seleccionada.set(null);
    this.accionPendiente.set(null);
    this.observacionesInput.set('');
  }

  aprobar(item: JustificacionRhItem): void {
    this.ejecutarResolucion(item, 'aprobar', null);
  }

  abrirComprobanteQr(id: number): void {
    this.qrTramiteId.set(id);
    this.qrOpen.set(true);
  }

  confirmarAccionConMotivo(item: JustificacionRhItem): void {
    const accion = this.accionPendiente();
    if (!accion) return;

    const obs = this.observacionesInput().trim();
    if (!obs) {
      this.toast.show({
        type: 'warning',
        title: 'Las observaciones administrativas son obligatorias.',
      });
      return;
    }

    this.ejecutarResolucion(item, accion, obs);
  }

  private ejecutarResolucion(
    item: JustificacionRhItem,
    accion: 'aprobar' | 'rechazar' | 'cancelar',
    obs: string | null,
  ): void {
    this.resolving.set(true);
    this.service
      .resolver(item.id, accion, obs)
      .pipe(finalize(() => this.resolving.set(false)))
      .subscribe({
        next: (updated) => {
          this.toast.show({
            type: 'success',
            title: `Justificación ${updated.folio} marcada como ${updated.estado}.`,
          });
          this.seleccionada.set(updated);
          this.accionPendiente.set(null);
          this.observacionesInput.set('');
          this.cargar();
        },
        error: (err: HttpErrorResponse) => {
          this.toast.show({
            type: 'error',
            title: err.error?.message ?? 'No se pudo resolver la justificación.',
          });
        },
      });
  }

  tonoDe(estado: unknown): RowFlagTone {
    switch (estado) {
      case 'aprobada':
        return 'activo';
      case 'pendiente':
        return 'licencia';
      default:
        return 'baja';
    }
  }

  pillTone(estado: string): StatusPillTone {
    switch (estado) {
      case 'aprobada':
        return 'activo';
      case 'pendiente':
        return 'casi_completo';
      default:
        return 'baja';
    }
  }
}
