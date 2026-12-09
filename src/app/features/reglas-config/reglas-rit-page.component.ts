import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TourService } from '../../core/tour/tour.service';
import {
  CategoriaRegla,
  PeriodoReglaCct,
  ReglaCct,
} from '../../core/reglas/reglas.models';
import { ReglasService } from '../../core/reglas/reglas.service';
import { AlertBanner } from '../../shared/ui/alert-banner/alert-banner.component';
import { Button } from '../../shared/ui/button/button.component';
import {
  DataTable,
  TableColumn,
  TableDensity,
  TableRow,
} from '../../shared/ui/data-table/data-table.component';
import { Drawer } from '../../shared/ui/drawer/drawer.component';
import { RowFlag, RowFlagTone } from '../../shared/ui/row-flag/row-flag.component';
import { RowLink } from '../../shared/ui/row-link/row-link.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { TourButton } from '../../shared/ui/tour-button/tour-button.component';

@Component({
  selector: 'app-reglas-rit-page',
  imports: [
    ReactiveFormsModule,
    AlertBanner,
    Button,
    DataTable,
    Drawer,
    RowFlag,
    RowLink,
    TourButton,
  ],
  templateUrl: './reglas-rit-page.component.html',
  styleUrl: './reglas-rit-page.component.scss',
})
export class ReglasRitPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly reglasService = inject(ReglasService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tour = inject(TourService);
  private tourPendiente = this.route.snapshot.queryParamMap.get('tour');

  constructor() {
    effect(() => {
      if (!this.loading() && this.tourPendiente === 'reglas-rit') {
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
    this.tour.iniciar('reglas-rit');
  }

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly togglingId = signal<number | null>(null);

  readonly reglasCct = signal<ReglaCct[]>([]);
  readonly filtroCategoria = signal<'todas' | CategoriaRegla>('todas');
  readonly densidad = signal<TableDensity>('standard');

  readonly drawerAbierto = signal(false);
  readonly editingRegla = signal<ReglaCct | null>(null);

  readonly densidades: readonly { id: TableDensity; label: string }[] = [
    { id: 'comfortable', label: 'Cómoda' },
    { id: 'standard', label: 'Normal' },
    { id: 'compact', label: 'Compacta' },
  ];

  readonly columnas: readonly TableColumn[] = [
    { key: 'categoria', header: 'Categoría' },
    { key: 'motivo_tipo', header: 'Motivo / Regla' },
    { key: 'periodo_etiqueta', header: 'Periodo' },
    { key: 'tope_texto', header: 'Tope', align: 'end' },
    { key: 'estado_texto', header: 'Estado' },
  ];

  readonly puedeGestionar = computed(() => this.auth.tienePermiso('reglas.gestionar'));

  readonly conteos = computed(() => {
    const lista = this.reglasCct();
    return {
      todas: lista.length,
      docente: lista.filter((r) => r.categoria === 'docente').length,
      administrativo: lista.filter((r) => r.categoria === 'administrativo').length,
    };
  });

  readonly filas = computed<readonly TableRow[]>(() => {
    const filtro = this.filtroCategoria();
    const lista =
      filtro === 'todas'
        ? this.reglasCct()
        : this.reglasCct().filter((r) => r.categoria === filtro);

    return lista.map((r) => ({
      ...r,
      periodo_etiqueta: this.etiquetaPeriodo(r.periodo),
      tope_texto: r.limite !== null ? String(r.limite) : 'Sin límite',
      estado_texto: r.activo ? 'Activa' : 'Inactiva',
    }));
  });

  readonly form = this.fb.nonNullable.group({
    categoria: ['docente' as CategoriaRegla, [Validators.required]],
    motivo_tipo: ['', [Validators.required, Validators.maxLength(100)]],
    periodo: ['cuatrimestre' as PeriodoReglaCct, [Validators.required]],
    limite: [3 as number | null, [Validators.min(1)]],
    cita_legal: ['', [Validators.maxLength(255)]],
  });

  ngOnInit(): void {
    this.cargar();

    this.form.controls.periodo.valueChanges.subscribe((periodo) => {
      const limiteCtrl = this.form.controls.limite;
      if (periodo === 'sin_limite') {
        limiteCtrl.clearValidators();
        limiteCtrl.setValue(null);
        limiteCtrl.disable({ emitEvent: false });
      } else {
        limiteCtrl.enable({ emitEvent: false });
        limiteCtrl.setValidators([Validators.required, Validators.min(1)]);
        if (limiteCtrl.value === null) {
          limiteCtrl.setValue(1);
        }
      }
      limiteCtrl.updateValueAndValidity({ emitEvent: false });
    });

    if (!this.puedeGestionar()) {
      this.form.disable();
    }
  }

  cargar(): void {
    this.loading.set(true);
    this.error.set(null);

    this.reglasService
      .listarReglasCct()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (lista) => this.reglasCct.set(lista),
        error: (err: HttpErrorResponse) => {
          this.error.set(this.extraerMensajeError(err, 'No se pudieron cargar las reglas RIT.'));
        },
      });
  }

  abrirEditar(row: TableRow): void {
    if (!this.puedeGestionar()) return;
    const regla = this.reglasCct().find((r) => r.id === row['id']) ?? (row as unknown as ReglaCct);
    this.editingRegla.set(regla);
    this.form.patchValue({
      categoria: regla.categoria,
      motivo_tipo: regla.motivo_tipo,
      periodo: regla.periodo,
      limite: regla.limite,
      cita_legal: regla.cita_legal ?? '',
    });
    this.drawerAbierto.set(true);
  }

  abrirDesdeEnlace(event: Event, row: TableRow): void {
    event.stopPropagation();
    this.abrirEditar(row);
  }

  cerrarDrawer(): void {
    this.drawerAbierto.set(false);
    this.editingRegla.set(null);
  }

  guardar(): void {
    const actual = this.editingRegla();
    if (!this.puedeGestionar() || !actual) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      categoria: actual.categoria,
      motivo_tipo: actual.motivo_tipo,
      periodo: raw.periodo,
      limite: raw.periodo === 'sin_limite' ? null : Number(raw.limite),
      cita_legal: raw.cita_legal.trim() || null,
    };

    this.saving.set(true);

    this.reglasService
      .actualizarReglaCct(actual.id, payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toast.show({
            type: 'success',
            title: 'Regla RIT actualizada y registrada en bitácora.',
          });
          this.cerrarDrawer();
          this.cargar();
        },
        error: (err: HttpErrorResponse) => {
          this.toast.show({
            type: 'error',
            title: this.extraerMensajeError(err, 'No se pudo actualizar la regla RIT.'),
          });
        },
      });
  }

  toggleEstado(regla: ReglaCct): void {
    if (!this.puedeGestionar()) return;
    this.togglingId.set(regla.id);
    this.reglasService
      .cambiarEstadoReglaCct(regla.id, !regla.activo)
      .pipe(finalize(() => this.togglingId.set(null)))
      .subscribe({
        next: (updated) => {
          this.toast.show({
            type: 'success',
            title: updated.activo ? 'Regla activada.' : 'Regla desactivada.',
          });
          this.editingRegla.set(updated);
          this.cargar();
        },
        error: (err: HttpErrorResponse) => {
          this.toast.show({
            type: 'error',
            title: this.extraerMensajeError(err, 'No se pudo cambiar el estado.'),
          });
        },
      });
  }

  tonoDe(activo: unknown): RowFlagTone {
    return activo ? 'activo' : 'baja';
  }

  etiquetaPeriodo(periodo: PeriodoReglaCct): string {
    switch (periodo) {
      case 'cuatrimestre':
        return 'Por cuatrimestre';
      case 'anio':
        return 'Por año calendario';
      case 'mes':
        return 'Por mes';
      case 'sin_limite':
        return 'Sin límite';
    }
  }

  private extraerMensajeError(err: HttpErrorResponse, fallback: string): string {
    if (err.status === 403) {
      return 'No tienes permiso para modificar las reglas RIT.';
    }
    return err.error?.message ?? fallback;
  }
}
