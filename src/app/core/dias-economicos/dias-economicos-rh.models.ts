export type EstadoDiaEconomicoRh = 'pendiente' | 'autorizado' | 'rechazado' | 'cancelado';

export interface SaldoDiasSolicitante {
  configurada: boolean;
  nombre_tramite?: string;
  tope_anio?: number;
  usados_anio?: number;
  disponibles_anio?: number;
  tope_mes?: number;
  usados_mes?: number;
  disponibles_mes?: number;
  tope_consecutivos?: number;
  antiguedad_meses?: number;
}

export interface DiaEconomicoRhItem {
  id: number;
  folio: string;
  empleado_id: number;
  nombre_tramite: string;
  fecha_solicitud: string;
  fecha_solicitada: string;
  estado: EstadoDiaEconomicoRh;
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
  saldo_dias: SaldoDiasSolicitante | null;
}

export interface ConteosDiasEconomicosRh {
  todas: number;
  pendiente: number;
  autorizado: number;
  rechazado: number;
  cancelado: number;
}

export interface ListadoDiasEconomicosRhResponse {
  data: DiaEconomicoRhItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    conteos: ConteosDiasEconomicosRh;
  };
}

export interface FiltrosDiasEconomicosRh {
  estado?: string;
  categoria?: string;
  fecha?: string;
  q?: string;
  page?: number;
  per_page?: number;
}
