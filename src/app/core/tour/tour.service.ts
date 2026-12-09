import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DriveStep, driver } from 'driver.js';

export type TourId = 'dashboard' | 'empleados';

const TOUR_STEPS: Record<TourId, readonly DriveStep[]> = {
  dashboard: [
    {
      element: '[data-tour="dashboard-kpis"]',
      popover: {
        title: 'Indicadores de plantilla',
        description:
          'Aquí ves el resumen de personal activo, en licencia, de baja y el promedio de completitud de expedientes.',
        side: 'bottom',
        align: 'start',
      },
    },
    {
      element: '[data-tour="dashboard-tabs"]',
      popover: {
        title: 'Vistas analíticas',
        description:
          'Cambia entre Plantilla, Semáforo y formación, Movimientos y Comunicación para explorar las gráficas detalladas de cada área.',
        side: 'bottom',
        align: 'start',
      },
    },
    {
      element: '[data-tour="dashboard-refresh"]',
      popover: {
        title: 'Actualizar cifras',
        description:
          'Haz clic aquí cuando necesites volver a consultar los datos más recientes del servidor.',
        side: 'left',
        align: 'start',
      },
    },
  ],
  empleados: [
    {
      element: '[data-tour="empleados-buscar"]',
      popover: {
        title: 'Buscar empleado',
        description:
          'Escribe nombre, correo o número de empleado. La búsqueda recorre todo el padrón en el servidor y vuelve a la primera página.',
        side: 'bottom',
        align: 'start',
      },
    },
    {
      element: '[data-tour="empleados-tabs"]',
      popover: {
        title: 'Filtrar por estatus',
        description:
          'Cambia entre Todos, Activos, Bajas definitivas y Licencias para consultar el listado según su situación laboral.',
        side: 'bottom',
        align: 'start',
      },
    },
    {
      element: '[data-tour="empleados-alta"]',
      popover: {
        title: 'Registrar nuevo empleado',
        description:
          'Abre el formulario guiado de alta para capturar identidad, datos laborales, adscripción y expediente.',
        side: 'left',
        align: 'start',
      },
    },
    {
      element: '[data-tour="empleados-tabla"]',
      popover: {
        title: 'Consultar ficha y acciones',
        description:
          'Haz clic en cualquier fila o en el nombre del empleado para abrir su ficha completa, ver documentos o editar información.',
        side: 'top',
        align: 'start',
      },
    },
    {
      element: '[data-tour="empleados-refresh"]',
      popover: {
        title: 'Actualizar listado',
        description:
          'Recarga los registros del padrón desde el servidor cuando necesites ver cambios recientes.',
        side: 'left',
        align: 'start',
      },
    },
  ],
};

/**
 * Orquesta tours interactivos paso a paso sobre los controles reales del DOM
 * usando `driver.js`.
 */
@Injectable({ providedIn: 'root' })
export class TourService {
  private readonly router = inject(Router);
  private activeDriver: ReturnType<typeof driver> | null = null;

  /** Navega a la ruta destino indicando el tour a iniciar en query params. */
  navegarEIniciar(ruta: string, tourId: TourId): void {
    void this.router.navigate([ruta], { queryParams: { tour: tourId } });
  }

  /**
   * Inicia el tour indicado filtrando únicamente los pasos cuyo elemento
   * exista actualmente en el DOM. Devuelve `true` si se mostró al menos un paso.
   */
  iniciar(tourId: TourId): boolean {
    if (typeof document === 'undefined') {
      return false;
    }

    const definicion = TOUR_STEPS[tourId];
    if (!definicion) {
      return false;
    }

    const steps = definicion.filter(
      (step) => typeof step.element === 'string' && document.querySelector(step.element) !== null,
    );
    if (steps.length === 0) {
      return false;
    }

    this.detener();
    this.activeDriver = driver({
      showProgress: true,
      animate: true,
      allowClose: true,
      nextBtnText: 'Siguiente →',
      prevBtnText: '← Anterior',
      doneBtnText: 'Finalizar',
      progressText: 'Paso {{current}} de {{total}}',
      popoverClass: 'utn-driver-popover',
      steps,
    });
    this.activeDriver.drive();
    return true;
  }

  detener(): void {
    if (this.activeDriver) {
      this.activeDriver.destroy();
      this.activeDriver = null;
    }
  }
}
