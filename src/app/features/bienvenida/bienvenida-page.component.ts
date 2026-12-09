import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TourId, TourService } from '../../core/tour/tour.service';
import { roleLabel } from '../../layout/sidebar/role-label';
import { playPageFlipSound } from './page-flip-sound';

interface PasoManual {
  readonly texto: string;
  readonly permisos?: readonly string[];
  readonly ruta?: string;
  readonly tourId?: TourId;
  readonly accionTexto?: string;
}

interface GuiaModuloConfig {
  readonly id: string;
  readonly marcaCorta: string;
  readonly titulo: string;
  readonly resumen: string;
  readonly ruta: string;
  readonly etiquetaBoton: string;
  readonly tourId?: TourId;
  readonly permisosRequeridos: readonly string[];
  readonly pasos: readonly PasoManual[];
}

export interface PasoVisible {
  readonly texto: string;
  readonly ruta?: string;
  readonly tourId?: TourId;
  readonly accionTexto?: string;
}

export interface GuiaModuloVisible {
  readonly id: string;
  readonly marcaCorta: string;
  readonly titulo: string;
  readonly resumen: string;
  readonly ruta: string;
  readonly etiquetaBoton: string;
  readonly tourId?: TourId;
  readonly pasos: readonly PasoVisible[];
  readonly pageNum: number;
  readonly modIndex: number;
}

type TipoCara = 'cover' | 'welcome' | 'index' | 'module' | 'notes' | 'back';

export interface CaraLibro {
  readonly tipo: TipoCara;
  readonly pageNum: number | string;
  readonly modulo?: GuiaModuloVisible;
}

export interface HojaLibro {
  readonly index: number;
  readonly isCover: boolean;
  readonly front: CaraLibro;
  readonly back: CaraLibro;
}

const CATALOGO_GUIAS: readonly GuiaModuloConfig[] = [
  {
    id: 'dashboard',
    marcaCorta: 'Panel',
    titulo: 'Panel general',
    resumen: 'Panorama en tiempo real de la plantilla, expedientes y movimientos del personal.',
    ruta: '/',
    etiquetaBoton: 'Panel general',
    tourId: 'dashboard',
    permisosRequeridos: ['dashboard.ver'],
    pasos: [
      { texto: 'Consulta arriba los contadores de activos, licencias y bajas del padrón.' },
      { texto: 'Cambia entre Plantilla, Semáforo, Movimientos y Comunicación para ver gráficas.' },
      { texto: 'Presiona "Actualizar" si acabas de hacer cambios y quieres refrescar las cifras.' },
    ],
  },
  {
    id: 'empleados-buscar',
    marcaCorta: 'Listado',
    titulo: 'Empleados · Búsqueda y filtros',
    resumen: 'Cómo localizar rápido a cualquier trabajador y filtrar el padrón por estatus.',
    ruta: '/empleados',
    etiquetaBoton: 'Empleados',
    tourId: 'empleados',
    permisosRequeridos: ['empleados.ver'],
    pasos: [
      {
        texto: 'Escribe nombre, correo o número en el buscador para consultar todo el padrón.',
        ruta: '/empleados',
        tourId: 'empleados',
        accionTexto: 'Ver tour',
      },
      { texto: 'Usa las pestañas Activos, Bajas definitivas, Licencias o Todos según lo que busques.' },
      { texto: 'Ajusta filas por página y densidad en el pie de la tabla para mayor comodidad.' },
    ],
  },
  {
    id: 'empleados-alta',
    marcaCorta: 'Alta',
    titulo: 'Empleados · Registrar alta',
    resumen: 'Cómo dar de alta a un nuevo trabajador capturando su expediente inicial.',
    ruta: '/empleados',
    etiquetaBoton: 'Empleados',
    tourId: 'empleados-alta',
    permisosRequeridos: ['empleados.crear'],
    pasos: [
      { texto: 'Haz clic en "Nuevo empleado" en la esquina superior derecha del padrón.' },
      { texto: 'Hoja 1 (Identidad): captura nombre, CURP, RFC, correo institucional y nacimiento.' },
      { texto: 'Hoja 2 (Laboral): asigna área, puesto (define categoría CCT), jornada y fecha de ingreso.' },
      { texto: 'Hojas 3 y 4: agrega formación académica y empleos externos si aplica, luego guarda.' },
    ],
  },
  {
    id: 'empleados-ficha',
    marcaCorta: 'Ficha',
    titulo: 'Empleados · Ficha y bajas',
    resumen: 'Cómo consultar el expediente de un trabajador y gestionar su ciclo de vida.',
    ruta: '/empleados',
    etiquetaBoton: 'Empleados',
    tourId: 'empleados-ficha',
    permisosRequeridos: ['empleados.ver_ficha', 'empleados.ver'],
    pasos: [
      { texto: 'Haz clic sobre cualquier fila del listado para abrir su ficha lateral.' },
      { texto: 'Revisa las 4 pestañas: Datos generales, Laboral, Formación y Documentos.' },
      {
        texto: 'Abre "Historial de adscripciones" para ver cambios previos de área o puesto.',
        permisos: ['empleados.ver_historial_adscripciones'],
      },
      {
        texto: 'Usa "Dar de baja" o "Reactivar / Reingresar" cuando cambie el estatus del trabajador.',
        permisos: ['empleados.dar_baja', 'empleados.reactivar'],
      },
    ],
  },
  {
    id: 'empleados-editar',
    marcaCorta: 'Edición',
    titulo: 'Empleados · Editar y corregir',
    resumen: 'Cómo actualizar datos de contacto, adscripción, formación o rectificar registros.',
    ruta: '/empleados',
    etiquetaBoton: 'Empleados',
    tourId: 'empleados-editar',
    permisosRequeridos: [
      'empleados.editar',
      'empleados.cambiar_adscripcion',
      'empleados.rectificar_identidad',
      'empleados.corregir_numero',
      'empleados.gestionar_formacion',
    ],
    pasos: [
      {
        texto: 'Dentro de la ficha del trabajador, presiona el botón "Editar" para abrir sus hojas.',
        permisos: ['empleados.editar'],
      },
      {
        texto: 'Actualiza correo, teléfono, domicilio o marca documentos entregados del expediente.',
        permisos: ['empleados.editar'],
      },
      {
        texto: 'Usa cambio de adscripción para mover de área/puesto conservando el historial.',
        permisos: ['empleados.cambiar_adscripcion'],
      },
      {
        texto: 'Rectifica nombre, CURP, RFC o número de empleado si hubo un error de captura.',
        permisos: ['empleados.rectificar_identidad', 'empleados.corregir_numero'],
      },
    ],
  },
  {
    id: 'semaforo',
    marcaCorta: 'Semáforo',
    titulo: 'Semáforo de documentos',
    resumen: 'Cómo detectar expedientes incompletos y enviar recordatorios automáticos.',
    ruta: '/semaforo-documentos',
    etiquetaBoton: 'Semáforo',
    tourId: 'semaforo',
    permisosRequeridos: ['empleados.ver_semaforo'],
    pasos: [
      { texto: 'Filtra por Rojo (incompleto), Amarillo (casi completo) o Verde (completo).' },
      {
        texto: 'Abre la ficha del trabajador para marcar los documentos que ya entregó.',
        permisos: ['empleados.editar'],
      },
      {
        texto: 'Presiona "Enviar recordatorio" para notificar por correo qué documentos le faltan.',
        permisos: ['empleados.enviar_recordatorios'],
      },
      {
        texto: 'Configura los días y frecuencia de envío automático en "Configurar recordatorios".',
        permisos: ['empleados.configurar_recordatorios'],
      },
    ],
  },
  {
    id: 'comunicados-redactar',
    marcaCorta: 'Redactar',
    titulo: 'Comunicados · Redactar y probar',
    resumen: 'Cómo armar un correo masivo segmentado con adjuntos y vista previa.',
    ruta: '/mensajeria',
    etiquetaBoton: 'Correos masivos',
    tourId: 'comunicados-redactar',
    permisosRequeridos: ['comunicados.crear'],
    pasos: [
      { texto: 'Paso 1: escribe asunto y cuerpo; puedes insertar variables como nombre o área.' },
      {
        texto: 'Paso 2: adjunta PDF o imágenes (respeta el límite de peso mostrado en pantalla).',
        permisos: ['comunicados.adjuntar'],
      },
      { texto: 'Paso 3: elige destinatarios (todos, por área, departamento o tipo de personal).' },
      {
        texto: 'Envía una prueba a tu correo para validar diseño antes de pedir autorización.',
        permisos: ['comunicados.enviar_prueba'],
      },
    ],
  },
  {
    id: 'comunicados-borradores',
    marcaCorta: 'Borradores',
    titulo: 'Comunicados · Borradores',
    resumen: 'Cómo guardar mensajes en progreso y retomarlos antes de enviarlos.',
    ruta: '/mensajeria/borradores',
    etiquetaBoton: 'Borradores',
    tourId: 'comunicados-borradores',
    permisosRequeridos: ['comunicados.crear', 'comunicados.ver'],
    pasos: [
      { texto: 'Al redactar un comunicado, usa "Guardar borrador" para no perder tu avance.' },
      { texto: 'Entra a Borradores, selecciona el mensaje y presiona "Continuar editando".' },
      { texto: 'Elimina los borradores que ya no necesites para mantener limpia la bandeja.' },
    ],
  },
  {
    id: 'comunicados-autorizar',
    marcaCorta: 'Autorizar',
    titulo: 'Comunicados · Autorizaciones',
    resumen: 'Cómo revisar, aprobar o rechazar comunicados pendientes antes de su envío.',
    ruta: '/mensajeria/autorizaciones',
    etiquetaBoton: 'Autorizaciones',
    tourId: 'comunicados-autorizar',
    permisosRequeridos: ['comunicados.autorizar', 'comunicados.enviar'],
    pasos: [
      { texto: 'Haz clic en un comunicado pendiente para abrir su vista previa y destinatarios.' },
      {
        texto: 'Presiona "Aprobar y enviar" para disparar el envío, o "Rechazar" indicando el motivo.',
        permisos: ['comunicados.autorizar'],
      },
      {
        texto: 'Si ya está autorizado, ejecuta el envío definitivo al padrón seleccionado.',
        permisos: ['comunicados.enviar'],
      },
    ],
  },
  {
    id: 'comunicados-historial',
    marcaCorta: 'Historial',
    titulo: 'Comunicados · Historial',
    resumen: 'Cómo verificar qué correos se entregaron correctamente y reintentar fallidos.',
    ruta: '/mensajeria/historial',
    etiquetaBoton: 'Historial',
    tourId: 'comunicados-historial',
    permisosRequeridos: ['comunicados.ver'],
    pasos: [
      { texto: 'Consulta la lista de comunicados enviados con su fecha y conteo de destinatarios.' },
      { texto: 'Abre el detalle de un envío para ver el estatus individual de cada correo.' },
      {
        texto: 'Si hubo fallos temporales, usa "Reintentar fallidos" para volver a encolarlos.',
        permisos: ['comunicados.autorizar'],
      },
    ],
  },
  {
    id: 'justificaciones',
    marcaCorta: 'Justificaciones',
    titulo: 'Operación · Justificaciones',
    resumen: 'Cómo validar formatos QR y resolver solicitudes de incidencia del personal.',
    ruta: '/operacion/justificaciones',
    etiquetaBoton: 'Justificaciones',
    tourId: 'justificaciones',
    permisosRequeridos: ['justificaciones.ver'],
    pasos: [
      { texto: 'Filtra por estatus (pendiente, aprobada, rechazada) o busca por empleado/folio.' },
      { texto: 'Revisa incidencia, motivo, fecha y descarga el PDF para cotejar el formato físico.' },
      {
        texto: 'Confirma entrega física y presiona "Aprobar" o "Rechazar" con observaciones.',
        permisos: ['justificaciones.resolver'],
      },
    ],
  },
  {
    id: 'dias-economicos',
    marcaCorta: 'Días Econ.',
    titulo: 'Operación · Días Económicos',
    resumen: 'Cómo revisar saldos y resolver solicitudes de días económicos o con goce.',
    ruta: '/operacion/dias-economicos',
    etiquetaBoton: 'Días Económicos',
    tourId: 'dias-economicos',
    permisosRequeridos: ['dias_economicos.ver'],
    pasos: [
      { texto: 'Consulta cada solicitud junto al saldo anual y mensual disponible del empleado.' },
      { texto: 'Verifica fechas solicitadas y si el empleado cumple con la antigüedad requerida.' },
      {
        texto: 'Aprueba, rechaza o cancela la solicitud dejando observaciones claras para el empleado.',
        permisos: ['dias_economicos.resolver'],
      },
    ],
  },
  {
    id: 'catalogos',
    marcaCorta: 'Catálogos',
    titulo: 'Sistema · Catálogos',
    resumen: 'Cómo administrar puestos, áreas y categorías CCT sin afectar expedientes activos.',
    ruta: '/admin/catalogos',
    etiquetaBoton: 'Catálogos',
    tourId: 'catalogos',
    permisosRequeridos: ['catalogos.ver'],
    pasos: [
      { texto: 'Cambia entre las pestañas Puestos, Áreas y Categorías CCT.' },
      {
        texto: 'Edita categoría o áreas de un puesto en línea (no aplica si tiene activos incompatibles).',
        permisos: ['catalogos.gestionar', 'catalogos.administrar'],
      },
      {
        texto: 'Revisa los avisos de diagnóstico arriba para corregir puestos sin área o sin uso.',
        permisos: ['catalogos.diagnosticar'],
      },
    ],
  },
  {
    id: 'reglas-rit',
    marcaCorta: 'Reglas RIT',
    titulo: 'Sistema · Reglas RIT',
    resumen: 'Cómo consultar y ajustar los límites por motivo para justificaciones.',
    ruta: '/admin/reglas-rit',
    etiquetaBoton: 'Reglas RIT',
    tourId: 'reglas-rit',
    permisosRequeridos: ['reglas.ver'],
    pasos: [
      { texto: 'Revisa los topes por categoría (Docente / Administrativo), motivo y periodo.' },
      {
        texto: 'Edita la regla correspondiente para ajustar límites, cita legal o vigencia.',
        permisos: ['reglas.gestionar'],
      },
    ],
  },
  {
    id: 'reglas-dias',
    marcaCorta: 'Parám. Días',
    titulo: 'Sistema · Parámetros Días',
    resumen: 'Cómo configurar topes anuales, mensuales y ventanas de fechas para días económicos.',
    ruta: '/admin/reglas-dias-economicos',
    etiquetaBoton: 'Parámetros Días',
    tourId: 'reglas-dias',
    permisosRequeridos: ['reglas.ver'],
    pasos: [
      { texto: 'Revisa los parámetros separados para Personal Docente y Personal Administrativo.' },
      {
        texto: 'Ajusta tope anual, tope mensual, consecutivos, antigüedad mínima y ventana de días.',
        permisos: ['reglas.gestionar'],
      },
    ],
  },
  {
    id: 'bitacora',
    marcaCorta: 'Bitácora',
    titulo: 'Sistema · Bitácora',
    resumen: 'Cómo auditar quién realizó cada cambio y qué valores fueron modificados.',
    ruta: '/bitacora',
    etiquetaBoton: 'Bitácora',
    tourId: 'bitacora',
    permisosRequeridos: ['bitacora.consultar'],
    pasos: [
      { texto: 'Filtra por rango de fechas, usuario actor o tipo de evento registrado.' },
      { texto: 'Haz clic en cualquier fila para abrir el detalle con los valores antes y después.' },
    ],
  },
  {
    id: 'usuarios',
    marcaCorta: 'Usuarios',
    titulo: 'Sistema · Usuarios y roles',
    resumen: 'Cómo otorgar acceso al backoffice y configurar qué permisos tiene cada rol.',
    ruta: '/admin/usuarios',
    etiquetaBoton: 'Usuarios y roles',
    tourId: 'usuarios',
    permisosRequeridos: ['usuarios.ver', 'roles.gestionar'],
    pasos: [
      {
        texto: 'Crea un usuario vinculándolo a un empleado activo y asignándole su rol.',
        permisos: ['usuarios.crear'],
      },
      {
        texto: 'Cambia el rol o activa/desactiva una cuenta cuando alguien cambie de funciones.',
        permisos: ['usuarios.editar', 'usuarios.cambiar_estado'],
      },
      {
        texto: 'Edita los permisos de cada rol en la pestaña Roles para controlar qué ve cada perfil.',
        permisos: ['roles.gestionar'],
      },
    ],
  },
];

@Component({
  selector: 'app-bienvenida-page',
  templateUrl: './bienvenida-page.component.html',
  styleUrl: './bienvenida-page.component.scss',
  host: {
    '(window:keydown)': 'onKeydown($event)',
    '(window:resize)': 'fit()',
  },
})
export class BienvenidaPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly tour = inject(TourService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly stageEl = viewChild<ElementRef<HTMLElement>>('stageEl');

  readonly rings = Array.from({ length: 16 }, (_, i) => i);
  readonly currentLeaf = signal(0);
  readonly bookScale = signal(1);
  readonly indexDrawerOpen = signal(false);

  private flipTimer: ReturnType<typeof setInterval> | null = null;
  private resizeObserver: ResizeObserver | null = null;

  readonly nombreUsuario = computed(() => this.auth.sesion()?.nombre?.trim() || 'Equipo UTN');
  readonly rolTexto = computed(() => {
    const rol = this.auth.rol();
    return rol ? roleLabel(rol) : 'Usuario autenticado';
  });
  readonly permisosLista = computed(() => Array.from(this.auth.permisos()).sort());
  readonly totalPermisos = computed(() => this.permisosLista().length);

  readonly guiasVisibles = computed<readonly GuiaModuloVisible[]>(() => {
    const permisos = this.auth.permisos();
    const filtrados = CATALOGO_GUIAS.filter((modulo) =>
      modulo.permisosRequeridos.some((clave) => permisos.has(clave)),
    );

    return filtrados.map((modulo, index) => ({
      id: modulo.id,
      marcaCorta: modulo.marcaCorta,
      titulo: modulo.titulo,
      resumen: modulo.resumen,
      ruta: modulo.ruta,
      etiquetaBoton: modulo.etiquetaBoton,
      tourId: modulo.tourId,
      pasos: modulo.pasos
        .filter((paso) => !paso.permisos || paso.permisos.some((clave) => permisos.has(clave)))
        .map((paso) => ({
          texto: paso.texto,
          ruta: paso.ruta,
          tourId: paso.tourId,
          accionTexto: paso.accionTexto,
        })),
      pageNum: index + 3,
      modIndex: index,
    }));
  });

  readonly hojas = computed<readonly HojaLibro[]>(() => {
    const modulos = this.guiasVisibles();
    const paginas: CaraLibro[] = [
      { tipo: 'cover', pageNum: '' },
      { tipo: 'welcome', pageNum: '' },
      { tipo: 'index', pageNum: 2 },
      ...modulos.map(
        (modulo): CaraLibro => ({
          tipo: 'module',
          pageNum: modulo.pageNum,
          modulo,
        }),
      ),
    ];

    if (paginas.length % 2 === 0) {
      paginas.push({ tipo: 'notes', pageNum: paginas.length });
    }
    paginas.push({ tipo: 'back', pageNum: '' });

    const totalHojas = paginas.length / 2;
    return Array.from({ length: totalHojas }, (_, idx) => ({
      index: idx,
      isCover: idx === 0,
      front: paginas[2 * idx],
      back: paginas[2 * idx + 1],
    }));
  });

  readonly totalHojas = computed(() => this.hojas().length);

  readonly etiquetaPagina = computed(() => {
    const cur = this.currentLeaf();
    const n = this.totalHojas();
    if (cur === 0) return 'Portada';
    if (cur >= n) return 'Contraportada';
    return `Páginas ${2 * cur - 1}–${2 * cur}`;
  });

  readonly bookTransform = computed(() => {
    const cur = this.currentLeaf();
    const n = this.totalHojas();
    if (cur === 0) return 'translateX(-240px)';
    if (cur >= n) return 'translateX(240px)';
    return 'none';
  });

  readonly showRings = computed(() => {
    const cur = this.currentLeaf();
    return cur > 0 && cur < this.totalHojas();
  });

  readonly visiblePageNumbers = computed<readonly number[]>(() => {
    const cur = this.currentLeaf();
    return [2 * cur - 1, 2 * cur];
  });

  constructor() {
    effect(() => {
      const n = this.totalHojas();
      if (this.currentLeaf() > n) {
        this.currentLeaf.set(0);
      }
    });

    afterNextRender(() => {
      this.fit();
      const stage = this.stageEl()?.nativeElement;
      if (stage && typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.fit());
        this.resizeObserver.observe(stage);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.clearFlipTimer();
      this.resizeObserver?.disconnect();
    });
  }

  turn(delta: number): void {
    const n = this.totalHojas();
    const prev = this.currentLeaf();
    const next = Math.max(0, Math.min(n, prev + delta));
    if (next !== prev) {
      this.currentLeaf.set(next);
      playPageFlipSound(delta > 0);
    }
  }

  toggleIndexDrawer(): void {
    this.indexDrawerOpen.update((open) => !open);
  }

  onLeafClick(leafIndex: number): void {
    const flipped = leafIndex < this.currentLeaf();
    this.turn(flipped ? -1 : 1);
  }

  goToPage(pageNum: number, event?: Event): void {
    event?.stopPropagation();
    const target = Math.ceil(pageNum / 2);
    this.clearFlipTimer();
    if (this.currentLeaf() === target) {
      return;
    }
    this.flipTimer = setInterval(() => {
      const cur = this.currentLeaf();
      if (cur === target) {
        this.clearFlipTimer();
        return;
      }
      this.turn(cur < target ? 1 : -1);
    }, 230);
  }

  navegarModulo(ruta: string, event: Event): void {
    event.stopPropagation();
    void this.router.navigateByUrl(ruta);
  }

  iniciarTourModulo(ruta: string, tourId: TourId, event: Event): void {
    event.stopPropagation();
    this.tour.navegarEIniciar(ruta, tourId);
  }

  ejecutarAccionPaso(paso: PasoVisible, event: Event): void {
    event.stopPropagation();
    if (paso.ruta && paso.tourId) {
      this.tour.navegarEIniciar(paso.ruta, paso.tourId);
      return;
    }
    if (paso.ruta) {
      void this.router.navigateByUrl(paso.ruta);
    }
  }

  zIndexOf(leafIndex: number): number {
    const cur = this.currentLeaf();
    return leafIndex < cur ? leafIndex : this.totalHojas() - leafIndex;
  }

  isMarkActive(pageNum: number): boolean {
    return this.visiblePageNumbers().includes(pageNum);
  }

  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'i') {
      if (this.guiasVisibles().length > 0) {
        event.preventDefault();
        this.toggleIndexDrawer();
      }
      return;
    }
    if (event.key === 'ArrowRight') {
      this.turn(1);
    } else if (event.key === 'ArrowLeft') {
      this.turn(-1);
    }
  }

  fit(): void {
    const stage = this.stageEl()?.nativeElement;
    if (!stage) {
      return;
    }
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (width <= 0 || height <= 0) {
      return;
    }
    const scale = Math.min((width - 16) / 980, (height - 16) / 640, 1.15);
    this.bookScale.set(Math.max(0.45, scale));
  }

  private clearFlipTimer(): void {
    if (this.flipTimer !== null) {
      clearInterval(this.flipTimer);
      this.flipTimer = null;
    }
  }
}
