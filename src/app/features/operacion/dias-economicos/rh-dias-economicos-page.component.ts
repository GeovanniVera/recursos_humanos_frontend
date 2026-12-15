import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { TourService } from '../../../core/tour/tour.service';
import {
  ConteosDiasEconomicosRh,
  DiaEconomicoRhItem,
} from '../../../core/dias-economicos/dias-economicos-rh.models';
import { DiasEconomicosRhService } from '../../../core/dias-economicos/dias-economicos-rh.service';
import { AlertBanner } from '../../../shared/ui/alert-banner/alert-banner.component';
import { Button } from '../../../shared/ui/button/button.component';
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
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { TourButton } from '../../../shared/ui/tour-button/tour-button.component';
import { formatearFechaLegible } from '../../../shared/utils/fecha-legible';

@Component({
  selector: 'app-rh-dias-economicos-page',
  imports: [
    FormsModule,
    AlertBanner,
    Button,
    DataTable,
    Drawer,
    Pagination,
    RowFlag,
    RowLink,
    TourButton,
  ],
  templateUrl: './rh-dias-economicos-page.component.html',
  styleUrl: './rh-dias-economicos-page.component.scss',
})
export class RhDiasEconomicosPage implements OnInit {
  private readonly service = inject(DiasEconomicosRhService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tour = inject(TourService);
  private tourPendiente = this.route.snapshot.queryParamMap.get('tour');

  constructor() {
    effect(() => {
      if (!this.loading() && this.tourPendiente === 'dias-economicos') {
        this.tourPendiente = null;
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { tour: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
        setTimeout(() => this.iniciarTour(), 80);
      }
    });
  }

  iniciarTour(): void {
    this.tour.iniciar('dias-economicos');
  }

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly items = signal<DiaEconomicoRhItem[]>([]);
  readonly conteos = signal<ConteosDiasEconomicosRh>({
    todas: 0,
    pendiente: 0,
    autorizado: 0,
    rechazado: 0,
    cancelado: 0,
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
    { key: 'nombre_tramite', header: 'Trámite' },
    { key: 'fecha_solicitada', header: 'Fecha solicitada' },
    { key: 'saldo_resumen', header: 'Saldo Anual / Mes' },
    { key: 'estado', header: 'Estado' },
  ];

  readonly filtroEstado = signal('todas');
  readonly filtroCategoria = signal('');
  readonly filtroFecha = signal('');
  readonly filtroBusqueda = signal('');

  readonly seleccionada = signal<DiaEconomicoRhItem | null>(null);
  readonly accionPendiente = signal<'rechazar' | 'cancelar' | null>(null);
  readonly observacionesInput = signal('');
  readonly resolving = signal(false);
  readonly formatearFecha = formatearFechaLegible;

  readonly puedeResolver = computed(() => this.auth.tienePermiso('dias_economicos.resolver'));

  readonly filas = computed<readonly TableRow[]>(() =>
    this.items().map((item) => ({
      ...item,
      fecha_solicitada: formatearFechaLegible(item.fecha_solicitada),
      trabajador: item.empleado?.nombre ?? 'Sin nombre',
      saldo_resumen: item.saldo_dias?.configurada
        ? `${item.saldo_dias.disponibles_anio}/${item.saldo_dias.tope_anio} · ${item.saldo_dias.disponibles_mes}/${item.saldo_dias.tope_mes}`
        : 'N/D',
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
          this.error.set(err.error?.message ?? 'No se pudo cargar la bandeja.');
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
    const item = this.items().find((i) => i.id === row['id']) ?? (row as unknown as DiaEconomicoRhItem);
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

  autorizar(item: DiaEconomicoRhItem): void {
    this.ejecutarResolucion(item, 'autorizar', null);
  }

  confirmarAccionConMotivo(item: DiaEconomicoRhItem): void {
    const accion = this.accionPendiente();
    if (!accion) return;

    const obs = this.observacionesInput().trim();
    if (!obs) {
      this.toast.show({
        type: 'warning',
        title: 'El motivo es obligatorio para rechazar o cancelar.',
      });
      return;
    }

    this.ejecutarResolucion(item, accion, obs);
  }

  private ejecutarResolucion(
    item: DiaEconomicoRhItem,
    accion: 'autorizar' | 'rechazar' | 'cancelar',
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
            title: `${updated.folio} marcado como ${updated.estado}.`,
          });
          this.seleccionada.set(updated);
          this.accionPendiente.set(null);
          this.observacionesInput.set('');
          this.cargar();
        },
        error: (err: HttpErrorResponse) => {
          this.toast.show({
            type: 'error',
            title: err.error?.message ?? 'No se pudo resolver la solicitud.',
          });
        },
      });
  }

  tonoDe(estado: unknown): RowFlagTone {
    switch (estado) {
      case 'autorizado':
        return 'activo';
      case 'pendiente':
        return 'licencia';
      default:
        return 'baja';
    }
  }
}
