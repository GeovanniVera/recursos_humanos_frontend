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
import { roleLabel } from '../../layout/sidebar/role-label';
import { playPageFlipSound } from './page-flip-sound';

interface PasoManual {
  readonly texto: string;
  readonly permisos?: readonly string[];
}

interface GuiaModuloConfig {
  readonly id: string;
  readonly marcaCorta: string;
  readonly titulo: string;
  readonly resumen: string;
  readonly ruta: string;
  readonly etiquetaBoton: string;
  readonly permisosRequeridos: readonly string[];
  readonly pasos: readonly PasoManual[];
}

export interface GuiaModuloVisible {
  readonly id: string;
  readonly marcaCorta: string;
  readonly titulo: string;
  readonly resumen: string;
  readonly ruta: string;
  readonly etiquetaBoton: string;
  readonly pasos: readonly string[];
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
    resumen: 'Consulta indicadores de plantilla, distribución por área y estado de expedientes.',
    ruta: '/',
    etiquetaBoton: 'Panel general',
    permisosRequeridos: ['dashboard.ver'],
    pasos: [
      { texto: 'Revisa los indicadores principales de personal activo y completitud.' },
      { texto: 'Cambia entre las pestañas analíticas para explorar métricas por área o puesto.' },
      { texto: 'Usa "Actualizar" en la esquina superior derecha para refrescar las cifras.' },
    ],
  },
  {
    id: 'empleados',
    marcaCorta: 'Empleados',
    titulo: 'Padrón de empleados',
    resumen: 'Consulta el listado del personal, su estatus laboral y su expediente.',
    ruta: '/empleados',
    etiquetaBoton: 'Empleados',
    permisosRequeridos: ['empleados.ver'],
    pasos: [
      { texto: 'Usa el buscador o las pestañas de estatus para localizar a un trabajador.' },
      {
        texto: 'Haz clic en "Nuevo empleado" para registrar un alta en el padrón.',
        permisos: ['empleados.crear'],
      },
      {
        texto: 'Abre la ficha para consultar sus datos, documentos y adscripciones.',
        permisos: ['empleados.ver_ficha', 'empleados.ver'],
      },
      {
        texto: 'Usa la acción de edición para actualizar datos, documentos o adscripción.',
        permisos: ['empleados.editar'],
      },
      {
        texto: 'Desde la ficha puedes gestionar bajas o reactivaciones cuando corresponda.',
        permisos: ['empleados.dar_baja', 'empleados.reactivar'],
      },
    ],
  },
  {
    id: 'semaforo',
    marcaCorta: 'Semáforo',
    titulo: 'Semáforo de documentos',
    resumen: 'Monitorea la completitud de expedientes y detecta documentos faltantes.',
    ruta: '/semaforo-documentos',
    etiquetaBoton: 'Semáforo',
    permisosRequeridos: ['empleados.ver_semaforo'],
    pasos: [
      { texto: 'Filtra por nivel de completitud o busca por nombre o número de empleado.' },
      {
        texto: 'Abre la ficha del trabajador para completar los documentos pendientes.',
        permisos: ['empleados.editar'],
      },
      {
        texto: 'Envía recordatorios por correo al personal con expediente incompleto.',
        permisos: ['empleados.enviar_recordatorios'],
      },
      {
        texto: 'Ajusta la frecuencia automática de avisos en la configuración de recordatorios.',
        permisos: ['empleados.configurar_recordatorios'],
      },
    ],
  },
  {
    id: 'comunicados',
    marcaCorta: 'Comunicados',
    titulo: 'Comunicados y mensajería',
    resumen: 'Redacta, revisa, autoriza y da seguimiento a los comunicados institucionales.',
    ruta: '/mensajeria',
    etiquetaBoton: 'Comunicados',
    permisosRequeridos: [
      'comunicados.crear',
      'comunicados.ver',
      'comunicados.autorizar',
      'comunicados.enviar',
    ],
    pasos: [
      {
        texto: 'Redacta un comunicado nuevo, segmenta destinatarios y guárdalo como borrador.',
        permisos: ['comunicados.crear'],
      },
      {
        texto: 'Envía una vista previa de prueba a tu correo antes de enviarlo al personal.',
        permisos: ['comunicados.enviar_prueba'],
      },
      {
        texto: 'Revisa y aprueba o rechaza comunicados pendientes en Autorizaciones.',
        permisos: ['comunicados.autorizar'],
      },
      {
        texto: 'Realiza el envío definitivo del comunicado a los destinatarios seleccionados.',
        permisos: ['comunicados.enviar'],
      },
      {
        texto: 'Consulta el estado de entrega en "Historial de envíos".',
        permisos: ['comunicados.ver'],
      },
    ],
  },
  {
    id: 'justificaciones',
    marcaCorta: 'Justificaciones',
    titulo: 'Justificaciones de incidencias',
    resumen: 'Consulta y da seguimiento a las solicitudes de justificación del personal.',
    ruta: '/operacion/justificaciones',
    etiquetaBoton: 'Justificaciones',
    permisosRequeridos: ['justificaciones.ver'],
    pasos: [
      { texto: 'Filtra las solicitudes por estado, fecha o trabajador y verifica el formato QR.' },
      {
        texto: 'Confirma la entrega física y aprueba o rechaza cada solicitud pendiente.',
        permisos: ['justificaciones.resolver'],
      },
    ],
  },
  {
    id: 'dias-economicos',
    marcaCorta: 'Días',
    titulo: 'Días económicos',
    resumen: 'Supervisa saldos y solicitudes de días económicos o con goce de sueldo.',
    ruta: '/operacion/dias-economicos',
    etiquetaBoton: 'Días Económicos',
    permisosRequeridos: ['dias_economicos.ver'],
    pasos: [
      { texto: 'Revisa las solicitudes registradas junto con el saldo disponible del trabajador.' },
      {
        texto: 'Aprueba, rechaza o cancela solicitudes conforme a la normativa vigente.',
        permisos: ['dias_economicos.resolver'],
      },
    ],
  },
  {
    id: 'catalogos',
    marcaCorta: 'Catálogos',
    titulo: 'Catálogos',
    resumen: 'Consulta y mantén las áreas, puestos y categorías CCT del sistema.',
    ruta: '/admin/catalogos',
    etiquetaBoton: 'Catálogos',
    permisosRequeridos: ['catalogos.ver'],
    pasos: [
      { texto: 'Navega entre las pestañas de Puestos, Áreas y Categorías CCT.' },
      {
        texto: 'Crea, edita o actualiza el estado de registros directamente desde el catálogo.',
        permisos: ['catalogos.gestionar', 'catalogos.administrar'],
      },
    ],
  },
  {
    id: 'reglas',
    marcaCorta: 'Reglas',
    titulo: 'Reglas RIT y parámetros de días',
    resumen: 'Consulta y configura los límites normativos para justificaciones y días económicos.',
    ruta: '/admin/reglas-rit',
    etiquetaBoton: 'Reglas RIT',
    permisosRequeridos: ['reglas.ver'],
    pasos: [
      { texto: 'Revisa los límites por periodo y categoría laboral en Reglas RIT y Parámetros Días.' },
      {
        texto: 'Edita los topes o vigencias normativas cuando exista una actualización.',
        permisos: ['reglas.gestionar'],
      },
    ],
  },
  {
    id: 'bitacora',
    marcaCorta: 'Bitácora',
    titulo: 'Bitácora del sistema',
    resumen: 'Audita los eventos y movimientos relevantes registrados en el backoffice.',
    ruta: '/bitacora',
    etiquetaBoton: 'Bitácora',
    permisosRequeridos: ['bitacora.consultar'],
    pasos: [
      { texto: 'Filtra por fecha, usuario o tipo de evento para rastrear cambios.' },
      { texto: 'Abre el detalle de cada registro para inspeccionar la carga de auditoría.' },
    ],
  },
  {
    id: 'usuarios',
    marcaCorta: 'Usuarios',
    titulo: 'Usuarios y roles',
    resumen: 'Administra cuentas de acceso al backoffice y sus permisos por rol.',
    ruta: '/admin/usuarios',
    etiquetaBoton: 'Usuarios y roles',
    permisosRequeridos: ['usuarios.ver', 'roles.gestionar'],
    pasos: [
      {
        texto: 'Da de alta nuevos usuarios vinculándolos a un empleado activo y un rol.',
        permisos: ['usuarios.crear'],
      },
      {
        texto: 'Actualiza el rol o activa/desactiva cuentas existentes.',
        permisos: ['usuarios.editar', 'usuarios.cambiar_estado'],
      },
      {
        texto: 'Configura la matriz de permisos asociada a cada rol del sistema.',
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
  private readonly destroyRef = inject(DestroyRef);

  private readonly stageEl = viewChild<ElementRef<HTMLElement>>('stageEl');

  readonly rings = Array.from({ length: 16 }, (_, i) => i);
  readonly currentLeaf = signal(0);
  readonly bookScale = signal(1);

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
      pasos: modulo.pasos
        .filter((paso) => !paso.permisos || paso.permisos.some((clave) => permisos.has(clave)))
        .map((paso) => paso.texto),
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
