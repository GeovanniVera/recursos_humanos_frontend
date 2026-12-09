import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TourService } from '../../core/tour/tour.service';
import { CategoriaRegla, ReglaDiaEconomico } from '../../core/reglas/reglas.models';
import { ReglasService } from '../../core/reglas/reglas.service';
import { AlertBanner } from '../../shared/ui/alert-banner/alert-banner.component';
import { Button } from '../../shared/ui/button/button.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { TourButton } from '../../shared/ui/tour-button/tour-button.component';

@Component({
  selector: 'app-reglas-dias-page',
  imports: [ReactiveFormsModule, AlertBanner, Button, TourButton],
  templateUrl: './reglas-dias-page.component.html',
  styleUrl: './reglas-dias-page.component.scss',
})
export class ReglasDiasPage implements OnInit {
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
      if (!this.loading() && this.tourPendiente === 'reglas-dias') {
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
    this.tour.iniciar('reglas-dias');
  }

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly savingDocente = signal(false);
  readonly savingAdmin = signal(false);

  readonly reglasDias = signal<ReglaDiaEconomico[]>([]);

  readonly puedeGestionar = computed(() => this.auth.tienePermiso('reglas.gestionar'));

  readonly reglaDocente = computed(() =>
    this.reglasDias().find((r) => r.categoria === 'docente') ?? null,
  );
  readonly reglaAdmin = computed(() =>
    this.reglasDias().find((r) => r.categoria === 'administrativo') ?? null,
  );

  readonly formDocente = this.fb.nonNullable.group({
    tope_anio: [15, [Validators.required, Validators.min(1)]],
    tope_mes: [2, [Validators.required, Validators.min(1)]],
    tope_consecutivos: [3, [Validators.required, Validators.min(1)]],
    antiguedad_meses: [6, [Validators.required, Validators.min(0)]],
    ventana_dias_atras: [60, [Validators.required, Validators.min(0)]],
    ventana_dias_adelante: [0, [Validators.required, Validators.min(0)]],
    cita_legal: ['', [Validators.maxLength(255)]],
  });

  readonly formAdmin = this.fb.nonNullable.group({
    tope_anio: [17, [Validators.required, Validators.min(1)]],
    tope_mes: [2, [Validators.required, Validators.min(1)]],
    tope_consecutivos: [3, [Validators.required, Validators.min(1)]],
    antiguedad_meses: [6, [Validators.required, Validators.min(0)]],
    ventana_dias_atras: [60, [Validators.required, Validators.min(0)]],
    ventana_dias_adelante: [0, [Validators.required, Validators.min(0)]],
    cita_legal: ['', [Validators.maxLength(255)]],
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.error.set(null);

    this.reglasService
      .listarReglasDiasEconomicos()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (dias) => {
          this.reglasDias.set(dias);
          this.sincronizarFormularios(dias);
        },
        error: (err: HttpErrorResponse) => {
          this.error.set(
            err.error?.message ?? 'No se pudieron cargar los parámetros de días económicos.',
          );
        },
      });
  }

  private sincronizarFormularios(dias: ReglaDiaEconomico[]): void {
    const doc = dias.find((d) => d.categoria === 'docente');
    if (doc) {
      this.formDocente.patchValue({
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
      this.formAdmin.patchValue({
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
      this.formDocente.disable();
      this.formAdmin.disable();
    }
  }

  guardar(categoria: CategoriaRegla): void {
    if (!this.puedeGestionar()) return;
    const form = categoria === 'docente' ? this.formDocente : this.formAdmin;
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
            title:
              err.status === 403
                ? 'No tienes permiso para modificar estos parámetros.'
                : (err.error?.message ?? 'No se pudieron actualizar los parámetros.'),
          });
        },
      });
  }
}
