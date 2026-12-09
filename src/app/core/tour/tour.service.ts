import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DriveStep, driver } from 'driver.js';

export type TourId =
  | 'dashboard'
  | 'empleados'
  | 'empleados-alta'
  | 'empleados-ficha'
  | 'empleados-editar'
  | 'semaforo'
  | 'comunicados-redactar'
  | 'comunicados-borradores'
  | 'comunicados-autorizar'
  | 'comunicados-historial'
  | 'justificaciones'
  | 'dias-economicos'
  | 'catalogos'
  | 'reglas-rit'
  | 'reglas-dias'
  | 'bitacora'
  | 'usuarios';

export interface TourPaso {
  readonly step: DriveStep;
  /** Pestaña que debe mostrarse en el DOM antes de enfocar este paso. */
  readonly tab?: string;
}

export interface TourOpciones {
  /** Callback para cambiar de pestaña cuando un paso pertenece a otra vista del mismo formulario. */
  readonly cambiarTab?: (tab: string) => void;
}

const TOUR_STEPS: Record<TourId, readonly TourPaso[]> = {
  dashboard: [
    {
      step: {
        element: '[data-tour="dashboard-kpis"]',
        popover: {
          title: 'Indicadores de plantilla',
          description:
            'Aquí ves el resumen de personal activo, en licencia, de baja y el promedio de completitud de expedientes.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="dashboard-tabs"]',
        popover: {
          title: 'Vistas analíticas',
          description:
            'Cambia entre Plantilla, Semáforo y formación, Movimientos y Comunicación para explorar las gráficas detalladas de cada área.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="dashboard-refresh"]',
        popover: {
          title: 'Actualizar cifras',
          description:
            'Haz clic aquí cuando necesites volver a consultar los datos más recientes del servidor.',
          side: 'left',
          align: 'start',
        },
      },
    },
  ],
  empleados: [
    {
      step: {
        element: '[data-tour="empleados-buscar"]',
        popover: {
          title: 'Buscar empleado',
          description:
            'Escribe nombre, correo o número de empleado. La búsqueda recorre todo el padrón en el servidor y vuelve a la primera página.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="empleados-tabs"]',
        popover: {
          title: 'Filtrar por estatus',
          description:
            'Cambia entre Todos, Activos, Bajas definitivas y Licencias para consultar el listado según su situación laboral.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="empleados-alta"]',
        popover: {
          title: 'Registrar nuevo empleado',
          description:
            'Abre el formulario guiado de alta para capturar identidad, datos laborales, adscripción y expediente.',
          side: 'left',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="empleados-tabla"]',
        popover: {
          title: 'Consultar ficha y acciones',
          description:
            'Haz clic en cualquier fila o en el nombre del empleado para abrir su ficha completa, ver documentos o editar información.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="empleados-refresh"]',
        popover: {
          title: 'Actualizar listado',
          description:
            'Recarga los registros del padrón desde el servidor cuando necesites ver cambios recientes.',
          side: 'left',
          align: 'start',
        },
      },
    },
  ],
  'empleados-alta': [
    {
      tab: 'identificacion',
      step: {
        element: '[data-tour="alta-tabs"]',
        popover: {
          title: 'Hojas del expediente',
          description:
            'Navega libremente entre Identificación, Plaza, Formación y Revisión. Cada pestaña muestra un contador con los campos pendientes.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'identificacion',
      step: {
        element: '[data-tour="alta-identificacion"]',
        popover: {
          title: 'Hoja 1 · Identificación',
          description:
            'Captura número de empleado, nombre completo, correo institucional y CURP; fecha de nacimiento, sexo y entidad se calculan automáticamente.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'plaza',
      step: {
        element: '[data-tour="alta-plaza"]',
        popover: {
          title: 'Hoja 2 · Plaza',
          description:
            'Elige el área de adscripción y el puesto (que define la categoría CCT), además del tipo de jornada y fecha de ingreso.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'formacion',
      step: {
        element: '[data-tour="alta-formacion"]',
        popover: {
          title: 'Hoja 3 · Grados académicos',
          description:
            'Registra la formación académica del trabajador e indica cuál es su grado máximo si corresponde.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'formacion',
      step: {
        element: '[data-tour="alta-experiencia"]',
        popover: {
          title: 'Hoja 3 · Experiencia y empleos',
          description:
            'Indica los años de experiencia pública/privada y declara si el trabajador cuenta con otro empleo externo vigente.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      tab: 'revision',
      step: {
        element: '[data-tour="alta-revision"]',
        popover: {
          title: 'Hoja 4 · Revisión y registro',
          description:
            'Revisa el resumen completo de los datos capturados y presiona "Registrar empleado" para guardar el alta en el padrón.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  'empleados-ficha': [
    {
      tab: 'ficha',
      step: {
        element: '[data-tour="ficha-tabs"]',
        popover: {
          title: 'Hojas del expediente',
          description:
            'Navega entre Ficha, Plaza, Formación y Estado. Los badges indican cuántos campos obligatorios faltan en cada sección.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'ficha',
      step: {
        element: '[data-tour="ficha-contenido"]',
        popover: {
          title: 'Hoja 1 · Datos generales',
          description:
            'Consulta identidad, CURP, RFC, contacto y domicilio del trabajador. Desde la barra superior también puedes abrir la edición.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      tab: 'plaza',
      step: {
        element: '[data-tour="ficha-acciones-plaza"]',
        popover: {
          title: 'Hoja 2 · Plaza y adscripciones',
          description:
            'Revisa área, puesto, categoría CCT y jornada. Con este botón consultas el historial completo de cambios de adscripción.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      tab: 'formacion',
      step: {
        element: '[data-tour="ficha-contenido"]',
        popover: {
          title: 'Hoja 3 · Formación',
          description:
            'Consulta los grados académicos registrados, experiencia laboral y empleos externos declarados.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      tab: 'estado',
      step: {
        element: '[data-tour="ficha-contenido"]',
        popover: {
          title: 'Hoja 4 · Estado y faltantes',
          description:
            'Verifica el estatus del expediente y el avance de completitud. Los campos faltantes tienen enlaces directos para ir a cada sección.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      tab: 'estado',
      step: {
        element: '[data-tour="ficha-acciones-estado"]',
        popover: {
          title: 'Bajas, reactivación y reingreso',
          description:
            'Registra una baja (si está activo), reactiva (si está en licencia), reingresa (si fue baja definitiva) o consulta el historial de bajas.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  'empleados-editar': [
    {
      tab: 'identificacion',
      step: {
        element: '[data-tour="alta-tabs"]',
        popover: {
          title: 'Hojas de edición',
          description:
            'Navega entre Identificación, Plaza y Formación para actualizar los datos del trabajador.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'identificacion',
      step: {
        element: '[data-tour="editar-identificacion"]',
        popover: {
          title: 'Hoja 1 · Identificación y contacto',
          description:
            'Actualiza correo, teléfono, domicilio o rectifica identidad (nombre, CURP, RFC) desde su acción auditada.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'identificacion',
      step: {
        element: '[data-tour="editar-corregir-num"]',
        popover: {
          title: 'Corregir número de empleado',
          description:
            'Si hubo un error de captura en el número de empleado, corrígelo desde este botón dedicado.',
          side: 'left',
          align: 'start',
        },
      },
    },
    {
      tab: 'plaza',
      step: {
        element: '[data-tour="editar-plaza"]',
        popover: {
          title: 'Hoja 2 · Plaza y adscripción',
          description:
            'Consulta la plaza vigente y realiza cambios de adscripción conservando el historial de movimientos.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'formacion',
      step: {
        element: '[data-tour="editar-formacion"]',
        popover: {
          title: 'Hoja 3 · Formación y empleos',
          description:
            'Agrega, edita o marca el grado académico máximo y administra los empleos externos del trabajador.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
  ],
  semaforo: [
    {
      step: {
        element: '[data-tour="semaforo-buscar"]',
        popover: {
          title: 'Buscar trabajador',
          description:
            'Filtra el semáforo por número de empleado o nombre para ubicar un expediente específico.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="semaforo-tabs"]',
        popover: {
          title: 'Filtrar por estado del expediente',
          description:
            'Cambia entre Todos, Rojo (incompleto), Amarillo (casi completo) y Verde (completo).',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="semaforo-tabla"]',
        popover: {
          title: 'Revisar faltantes y abrir ficha',
          description:
            'Haz clic en cualquier fila para abrir la ficha del trabajador, revisar qué documentos faltan o enviar un recordatorio individual.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="semaforo-recordatorios"]',
        popover: {
          title: 'Recordatorios por lote',
          description:
            'Consulta el estado de los envíos automáticos y dispara recordatorios por correo a expedientes incompletos o casi completos.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="semaforo-config"]',
        popover: {
          title: 'Configuración e historial',
          description:
            'Ajusta la frecuencia de los recordatorios automáticos y revisa el historial de correos enviados.',
          side: 'left',
          align: 'start',
        },
      },
    },
  ],
  'comunicados-redactar': [
    {
      step: {
        element: '[data-tour="mensajeria-redaccion"]',
        popover: {
          title: '01 · Redacción y variables',
          description:
            'Escribe el asunto, inserta prefijos rápidos o variables dinámicas (+ Nombre, + Área) y da formato al cuerpo del correo.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="mensajeria-adjuntos"]',
        popover: {
          title: '02 · Adjuntos e imágenes',
          description:
            'Sube documentos PDF, Word o Excel, o embebe imágenes dentro del cuerpo del comunicado.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="mensajeria-destinatarios"]',
        popover: {
          title: '03 · Segmentación de destinatarios',
          description:
            'Elige a todo el padrón o filtra por área, departamento o tipo de personal activo con correo institucional.',
          side: 'left',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="mensajeria-acciones"]',
        popover: {
          title: 'Vista previa, prueba y envío',
          description:
            'Valida el resultado con Vista previa o Enviar prueba a tu correo, guarda un borrador o envía a autorización/dispersión.',
          side: 'top',
          align: 'end',
        },
      },
    },
  ],
  'comunicados-borradores': [
    {
      step: {
        element: '[data-tour="borradores-buscar"]',
        popover: {
          title: 'Buscar borrador',
          description:
            'Filtra tus borradores privados por asunto para retomar rápidamente un comunicado pendiente.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="borradores-tabla"]',
        popover: {
          title: 'Continuar o eliminar',
          description:
            'Haz clic en cualquier fila para abrir el borrador en el editor, o usa Eliminar para descartarlo.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  'comunicados-autorizar': [
    {
      step: {
        element: '[data-tour="autorizaciones-buscar"]',
        popover: {
          title: 'Buscar solicitud',
          description:
            'Localiza comunicados por asunto, folio o solicitante.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="autorizaciones-tabs"]',
        popover: {
          title: 'Filtrar por estado',
          description:
            'Cambia entre Pendientes, Aprobadas y Rechazadas para dar seguimiento a cada solicitud.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="autorizaciones-tabla"]',
        popover: {
          title: 'Revisar, aprobar o rechazar',
          description:
            'Haz clic en una fila para abrir la vista previa con destinatarios y aprobar el envío o devolverlo con observaciones.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  'comunicados-historial': [
    {
      step: {
        element: '[data-tour="historial-buscar"]',
        popover: {
          title: 'Buscar en el historial',
          description:
            'Busca comunicados enviados por asunto, folio o remitente.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="historial-tabs"]',
        popover: {
          title: 'Filtrar por avance de entrega',
          description:
            'Alterna entre Todos, Completados, En progreso o Con fallos para detectar envíos con incidencias.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="historial-tabla"]',
        popover: {
          title: 'Detalle por destinatario y reintento',
          description:
            'Abre cualquier comunicado para ver el estatus individual de entrega y reintentar envíos fallidos.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  justificaciones: [
    {
      step: {
        element: '[data-tour="justificaciones-filtros"]',
        popover: {
          title: 'Filtrar solicitudes',
          description:
            'Busca por folio o trabajador y filtra por categoría (Docente / Administrativo), incidencia o fecha.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="justificaciones-tabs"]',
        popover: {
          title: 'Estatus de la bandeja',
          description:
            'Cambia entre Todas, Pendientes, Aprobadas, Rechazadas o Canceladas para priorizar el cotejo.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="justificaciones-tabla"]',
        popover: {
          title: 'Cotejar PDF y dictaminar',
          description:
            'Haz clic en una solicitud para revisar el motivo, descargar el PDF del formato físico y aprobar o rechazar con observaciones.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  'dias-economicos': [
    {
      step: {
        element: '[data-tour="dias-filtros"]',
        popover: {
          title: 'Filtrar solicitudes',
          description:
            'Busca por folio o trabajador y filtra por categoría laboral o fecha solicitada.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="dias-tabs"]',
        popover: {
          title: 'Estatus de dictamen',
          description:
            'Alterna entre Todas, Pendientes, Autorizados, Rechazados y Cancelados.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="dias-tabla"]',
        popover: {
          title: 'Saldos y resolución',
          description:
            'Revisa el saldo anual/mensual en la tabla y abre cualquier fila para autorizar, rechazar o cancelar con observaciones.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  catalogos: [
    {
      tab: 'puestos',
      step: {
        element: '[data-tour="catalogos-diagnostico"]',
        popover: {
          title: 'Avisos de diagnóstico',
          description:
            'Detecta puestos sin área asignada o sin categoría CCT para corregir inconsistencias antes de dar de alta personal.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'puestos',
      step: {
        element: '[data-tour="catalogos-tabs"]',
        popover: {
          title: 'Secciones de catálogos',
          description:
            'Alterna entre Puestos, Categorías CCT y Áreas de adscripción.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'puestos',
      step: {
        element: '[data-tour="catalogos-panel-puestos"]',
        popover: {
          title: 'Puestos',
          description:
            'Edita la categoría o áreas de un puesto en línea. No se permite cambiar si tiene empleados activos incompatibles.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      tab: 'categorias',
      step: {
        element: '[data-tour="catalogos-panel-categorias"]',
        popover: {
          title: 'Categorías CCT',
          description:
            'Consulta las categorías del contrato colectivo que determinan reglas de incidencias y días económicos.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      tab: 'areas',
      step: {
        element: '[data-tour="catalogos-panel-areas"]',
        popover: {
          title: 'Áreas UTN',
          description:
            'Revisa la estructura jerárquica de áreas y departamentos asignables en las plazas.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  'reglas-rit': [
    {
      step: {
        element: '[data-tour="reglas-rit-tabs"]',
        popover: {
          title: 'Filtrar por categoría',
          description:
            'Cambia entre Todas, Docente y Administrativo para consultar los topes vigentes de cada tipo de personal.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="reglas-rit-tabla"]',
        popover: {
          title: 'Consultar y editar reglas',
          description:
            'Haz clic en una fila para ajustar topes máximos, cita legal o vigencia. Cada cambio queda registrado en bitácora.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  'reglas-dias': [
    {
      step: {
        element: '[data-tour="reglas-dias-grid"]',
        popover: {
          title: 'Parámetros por categoría',
          description:
            'Configura de forma independiente para Docente y Administrativo el tope anual, mensual, días consecutivos, antigüedad mínima y ventana de fechas.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  bitacora: [
    {
      step: {
        element: '[data-tour="bitacora-filtros"]',
        popover: {
          title: 'Filtros de auditoría',
          description:
            'Filtra los movimientos por módulo, acción, correo del usuario actor, nombre o rango de fechas.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      step: {
        element: '[data-tour="bitacora-tabla"]',
        popover: {
          title: 'Detalle antes y después',
          description:
            'Haz clic en cualquier movimiento para abrir el panel lateral con los valores anteriores y posteriores al cambio.',
          side: 'top',
          align: 'start',
        },
      },
    },
  ],
  usuarios: [
    {
      tab: 'usuarios',
      step: {
        element: '[data-tour="usuarios-tabs"]',
        popover: {
          title: 'Cuentas y roles',
          description:
            'Alterna entre el padrón de cuentas de acceso al backoffice y la matriz de permisos por rol.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'usuarios',
      step: {
        element: '[data-tour="usuarios-filtros"]',
        popover: {
          title: 'Buscar y filtrar cuentas',
          description:
            'Localiza cuentas por nombre, correo o número de empleado y filtra por rol o estado.',
          side: 'bottom',
          align: 'start',
        },
      },
    },
    {
      tab: 'usuarios',
      step: {
        element: '[data-tour="usuarios-tabla"]',
        popover: {
          title: 'Gestionar cuentas',
          description:
            'Cambia el rol asignado o activa/suspende el acceso de un usuario al backoffice.',
          side: 'top',
          align: 'start',
        },
      },
    },
    {
      tab: 'roles',
      step: {
        element: '[data-tour="usuarios-roles-panel"]',
        popover: {
          title: 'Roles y matriz de permisos',
          description:
            'Selecciona un rol de la izquierda para activar o ajustar los permisos y alcances de cada módulo.',
          side: 'top',
          align: 'start',
        },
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
   * Inicia el tour indicado. Si se provee `cambiarTab`, conserva los pasos que
   * viven en otras pestañas y cambia de pestaña automáticamente al avanzar o
   * retroceder. Devuelve `true` si se mostró al menos un paso.
   */
  iniciar(tourId: TourId, opciones?: TourOpciones): boolean {
    if (typeof document === 'undefined') {
      return false;
    }

    const definicion = TOUR_STEPS[tourId];
    if (!definicion) {
      return false;
    }

    const cambiarTab = opciones?.cambiarTab;
    const pasos = cambiarTab
      ? [...definicion]
      : definicion.filter(
          (item) =>
            typeof item.step.element === 'string' && document.querySelector(item.step.element) !== null,
        );

    if (pasos.length === 0) {
      return false;
    }

    this.detener();

    const iniciarDriver = (): void => {
      this.activeDriver = driver({
        showProgress: true,
        animate: true,
        allowClose: true,
        nextBtnText: 'Siguiente →',
        prevBtnText: '← Anterior',
        doneBtnText: 'Finalizar',
        progressText: 'Paso {{current}} de {{total}}',
        popoverClass: 'utn-driver-popover',
        steps: pasos.map((item) => item.step),
        onNextClick: (_el, _step, opts) => {
          if (!opts.driver.hasNextStep()) {
            opts.driver.destroy();
            return;
          }
          const actual = opts.driver.getActiveIndex() ?? 0;
          const siguiente = pasos[actual + 1];
          if (siguiente?.tab && cambiarTab) {
            cambiarTab(siguiente.tab);
            setTimeout(() => opts.driver.moveNext(), 40);
          } else {
            opts.driver.moveNext();
          }
        },
        onPrevClick: (_el, _step, opts) => {
          if (!opts.driver.hasPreviousStep()) {
            return;
          }
          const actual = opts.driver.getActiveIndex() ?? 0;
          const anterior = pasos[actual - 1];
          if (anterior?.tab && cambiarTab) {
            cambiarTab(anterior.tab);
            setTimeout(() => opts.driver.movePrevious(), 40);
          } else {
            opts.driver.movePrevious();
          }
        },
      });
      this.activeDriver.drive(0);
    };

    const primerTab = pasos[0]?.tab;
    if (primerTab && cambiarTab) {
      cambiarTab(primerTab);
      setTimeout(iniciarDriver, 40);
    } else {
      iniciarDriver();
    }

    return true;
  }

  detener(): void {
    if (this.activeDriver) {
      this.activeDriver.destroy();
      this.activeDriver = null;
    }
  }
}
