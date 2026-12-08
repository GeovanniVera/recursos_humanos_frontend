export type EstadoJustificacionRh = 'pendiente' | 'aprobada' | 'rechazada' | 'cancelada';

export interface SaldoPeriodoSolicitante {
  regla_id: number;
  motivo_tipo: string;
  periodo: string;
  periodo_etiqueta: string;
  limite: number | null;
  usados: number;
  disponibles: number | null;
}

export interface JustificacionRhItem {
  id: number;
  folio: string;
  empleado_id: number;
  tipo_incidencia: string;
  motivo: string;
  lugar_comision: string | null;
  curso_lugar_nombre: string | null;
  especificar_otro: string | null;
  notas: string | null;
  fecha_solicitud: string;
  fecha_incidencia: string;
  entrega_fisica_confirmada: boolean;
  estado: EstadoJustificacionRh;
  observaciones_admin: string | null;
  fecha_respuesta: string | null;
  empleado?: {
    id: number;
    num_empleado: string;
    nombre: string;
    categoria_cct?: { tipo: string; descripcion: string } | null;
    area?: { nombre: string } | null;
    puesto?: { nombre: string } | null;
  } | null;
  admin?: {
    id: number;
    empleado?: { nombre: string } | null;
  } | null;
  saldos_periodo: SaldoPeriodoSolicitante[];
}

export interface ConteosJustificacionesRh {
  todas: number;
  pendiente: number;
  aprobada: number;
  rechazada: number;
  cancelada: number;
}

export interface ListadoJustificacionesRhResponse {
  data: JustificacionRhItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    conteos: ConteosJustificacionesRh;
  };
}

export interface FiltrosJustificacionesRh {
  estado?: string;
  categoria?: string;
  tipo_incidencia?: string;
  fecha?: string;
  q?: string;
  page?: number;
  per_page?: number;
}
