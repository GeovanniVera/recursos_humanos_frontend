import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import {
  CategoriaRegla,
  PeriodoReglaCct,
  ReglaCct,
  ReglaDiaEconomico,
} from '../../core/reglas/reglas.models';
import { ReglasService } from '../../core/reglas/reglas.service';
import { AlertBanner } from '../../shared/ui/alert-banner/alert-banner.component';
import { Button } from '../../shared/ui/button/button.component';
import { PageHeader } from '../../shared/ui/page-header/page-header.component';
import { StatusPill } from '../../shared/ui/status-pill/status-pill.component';
import { ToastService } from '../../shared/ui/toast/toast.service';

export type TabConfigReglas = 'cct' | 'dias';

@Component({
  selector: 'app-reglas-config-page',
  imports: [ReactiveFormsModule, AlertBanner, Button, PageHeader, StatusPill],
  templateUrl: './reglas-config-page.component.html',
  styleUrl: './reglas-config-page.component.scss',
})
export class ReglasConfigPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly reglasService = inject(ReglasService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<TabConfigReglas>('cct');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly savingCct = signal(false);
  readonly savingDocente = signal(false);
  readonly savingAdmin = signal(false);
  readonly togglingId = signal<number | null>(null);

  readonly reglasCct = signal<ReglaCct[]>([]);
  readonly reglasDias = signal<ReglaDiaEconomico[]>([]);
  readonly filtroCategoriaCct = signal<'todas' | CategoriaRegla>('todas');
  readonly editingRegla = signal<ReglaCct | null>(null);

  readonly puedeGestionar = computed(() => {
    if ((this.auth.permisos?.().size ?? 0) > 0) {
      return this.auth.tienePermiso('reglas.gestionar');
    }
    const rol = this.auth.rol();
    return rol === 'ADMIN' || rol === 'SUPER_ADMIN' || rol === 'SISTEMAS';
  });

  readonly reglasCctFiltradas = computed(() => {
    const filtro = this.filtroCategoriaCct();
    const lista = this.reglasCct();
    return filtro === 'todas' ? lista : lista.filter((r) => r.categoria === filtro);
  });

  readonly reglaDocente = computed(() =>
    this.reglasDias().find((r) => r.categoria === 'docente') ?? null,
  );
  readonly reglaAdmin = computed(() =>
    this.reglasDias().find((r) => r.categoria === 'administrativo') ?? null,
  );

  readonly formCct = this.fb.nonNullable.group({
    categoria: ['docente' as CategoriaRegla, [Validators.required]],
    motivo_tipo: ['', [Validators.required, Validators.maxLength(100)]],
    periodo: ['cuatrimestre' as PeriodoReglaCct, [Validators.required]],
    limite: [3 as number | null, [Validators.min(1)]],
    cita_legal: ['', [Validators.maxLength(255)]],
  });

  readonly formDiasDocente = this.fb.nonNullable.group({
    tope_anio: [15, [Validators.required, Validators.min(1)]],
    tope_mes: [2, [Validators.required, Validators.min(1)]],
    tope_consecutivos: [3, [Validators.required, Validators.min(1)]],
    antiguedad_meses: [6, [Validators.required, Validators.min(0)]],
    ventana_dias_atras: [60, [Validators.required, Validators.min(0)]],
    ventana_dias_adelante: [0, [Validators.required, Validators.min(0)]],
    cita_legal: ['', [Validators.maxLength(255)]],
  });

  readonly formDiasAdmin = this.fb.nonNullable.group({
    tope_anio: [17, [Validators.required, Validators.min(1)]],
    tope_mes: [2, [Validators.required, Validators.min(1)]],
    tope_consecutivos: [3, [Validators.required, Validators.min(1)]],
    antiguedad_meses: [6, [Validators.required, Validators.min(0)]],
    ventana_dias_atras: [60, [Validators.required, Validators.min(0)]],
    ventana_dias_adelante: [0, [Validators.required, Validators.min(0)]],
    cita_legal: ['', [Validators.maxLength(255)]],
  });

  ngOnInit(): void {
    this.cargarTodo();

    this.formCct.controls.periodo.valueChanges.subscribe((periodo) => {
      const limiteCtrl = this.formCct.controls.limite;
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
  }

  cargarTodo(): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      cct: this.reglasService.listarReglasCct(),
      dias: this.reglasService.listarReglasDiasEconomicos(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ cct, dias }) => {
          this.reglasCct.set(cct);
          this.reglasDias.set(dias);
          this.sincronizarFormulariosDias(dias);
        },
        error: (err: HttpErrorResponse) => {
          this.error.set(this.extraerMensajeError(err, 'No se pudieron cargar las reglas.'));
        },
      });
  }

  private sincronizarFormulariosDias(dias: ReglaDiaEconomico[]): void {
    const doc = dias.find((d) => d.categoria === 'docente');
    if (doc) {
      this.formDiasDocente.patchValue({
        tope_anio: doc.tope_anio,
        tope_mes: doc.tope_mes,
        tope_consecutivos: doc.tope_consecutivos,
        antiguedad_meses: doc.antiguedad_meses,
        ventana_dias_atras: doc.ventana_dias_atras,
        ventana_dias_adelante: doc.ventana_dias_adelante,
        cita_legal: doc.cita_legal ?? '',
      });
    }

    const adm = dias.find((d) => d.categoria === 'administrativo');
    if (adm) {
      this.formDiasAdmin.patchValue({
        tope_anio: adm.tope_anio,
        tope_mes: adm.tope_mes,
        tope_consecutivos: adm.tope_consecutivos,
        antiguedad_meses: adm.antiguedad_meses,
        ventana_dias_atras: adm.ventana_dias_atras,
        ventana_dias_adelante: adm.ventana_dias_adelante,
        cita_legal: adm.cita_legal ?? '',
      });
    }

    if (!this.puedeGestionar()) {
      this.formCct.disable();
      this.formDiasDocente.disable();
      this.formDiasAdmin.disable();
    }
  }

  editarRegla(regla: ReglaCct): void {
    if (!this.puedeGestionar()) return;
    this.editingRegla.set(regla);
    this.formCct.patchValue({
      categoria: regla.categoria,
      motivo_tipo: regla.motivo_tipo,
      periodo: regla.periodo,
      limite: regla.limite,
      cita_legal: regla.cita_legal ?? '',
    });
  }

  cancelarEdicion(): void {
    this.editingRegla.set(null);
    this.formCct.reset({
      categoria: 'docente',
      motivo_tipo: '',
      periodo: 'cuatrimestre',
      limite: 3,
      cita_legal: '',
    });
  }

  guardarReglaCct(): void {
    if (!this.puedeGestionar()) return;
    if (this.formCct.invalid) {
      this.formCct.markAllAsTouched();
      return;
    }

    const raw = this.formCct.getRawValue();
    const payload = {
      categoria: raw.categoria,
      motivo_tipo: raw.motivo_tipo.trim(),
      periodo: raw.periodo,
      limite: raw.periodo === 'sin_limite' ? null : Number(raw.limite),
      cita_legal: raw.cita_legal.trim() || null,
    };

    const actual = this.editingRegla();
    this.savingCct.set(true);

    const req$ = actual
      ? this.reglasService.actualizarReglaCct(actual.id, payload)
      : this.reglasService.crearReglaCct(payload);

    req$.pipe(finalize(() => this.savingCct.set(false))).subscribe({
      next: () => {
        this.toast.show({
          type: 'success',
          title: actual
            ? 'Regla CCT actualizada y registrada en bitácora.'
            : 'Regla CCT registrada y activada.',
        });
        this.cancelarEdicion();
        this.reglasService.listarReglasCct().subscribe((lista) => this.reglasCct.set(lista));
      },
      error: (err: HttpErrorResponse) => {
        this.toast.show({
          type: 'error',
          title: this.extraerMensajeError(err, 'No se pudo guardar la regla CCT.'),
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
        next: () => {
          this.toast.show({
            type: 'success',
            title: regla.activo ? 'Regla desactivada.' : 'Regla activada.',
          });
          this.reglasService.listarReglasCct().subscribe((lista) => this.reglasCct.set(lista));
        },
        error: (err: HttpErrorResponse) => {
          this.toast.show({
            type: 'error',
            title: this.extraerMensajeError(err, 'No se pudo cambiar el estado.'),
          });
        },
      });
  }

  guardarParametrosDias(categoria: CategoriaRegla): void {
    if (!this.puedeGestionar()) return;
    const form = categoria === 'docente' ? this.formDiasDocente : this.formDiasAdmin;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    const savingSignal = categoria === 'docente' ? this.savingDocente : this.savingAdmin;
    savingSignal.set(true);

    const raw = form.getRawValue();
    this.reglasService
      .actualizarReglaDiasEconomicos(categoria, {
        tope_anio: Number(raw.tope_anio),
        tope_mes: Number(raw.tope_mes),
        tope_consecutivos: Number(raw.tope_consecutivos),
        antiguedad_meses: Number(raw.antiguedad_meses),
        ventana_dias_atras: Number(raw.ventana_dias_atras),
        ventana_dias_adelante: Number(raw.ventana_dias_adelante),
        cita_legal: raw.cita_legal.trim() || null,
      })
      .pipe(finalize(() => savingSignal.set(false)))
      .subscribe({
        next: (updated) => {
          this.reglasDias.update((lista) =>
            lista.map((item) => (item.categoria === categoria ? updated : item)),
          );
          this.toast.show({
            type: 'success',
            title: `Parámetros de ${categoria === 'docente' ? 'Docente' : 'Administrativo'} guardados en bitácora.`,
          });
        },
        error: (err: HttpErrorResponse) => {
          this.toast.show({
            type: 'error',
            title: this.extraerMensajeError(err, 'No se pudieron actualizar los parámetros.'),
          });
        },
      });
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
      return 'No tienes permiso para modificar la configuración de reglas.';
    }
    return err.error?.message ?? fallback;
  }
}
