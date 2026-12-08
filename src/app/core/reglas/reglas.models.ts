export type CategoriaRegla = 'docente' | 'administrativo';
export type PeriodoReglaCct = 'anio' | 'cuatrimestre' | 'mes' | 'sin_limite';

export interface ReglaCct {
  id: number;
  categoria: CategoriaRegla;
  motivo_tipo: string;
  periodo: PeriodoReglaCct;
  limite: number | null;
  cita_legal: string | null;
  activo: boolean;
  orden: number;
  created_at?: string;
  updated_at?: string;
}

export interface GuardarReglaCctRequest {
  categoria: CategoriaRegla;
  motivo_tipo: string;
  periodo: PeriodoReglaCct;
  limite: number | null;
  cita_legal?: string | null;
}

export interface ReglaDiaEconomico {
  id: number;
  categoria: CategoriaRegla;
  nombre_tramite: string;
  tope_anio: number;
  tope_mes: number;
  tope_consecutivos: number;
  antiguedad_meses: number;
  ventana_dias_atras: number;
  ventana_dias_adelante: number;
  activo: boolean;
  cita_legal: string | null;
  updated_at?: string;
}

export interface ActualizarReglaDiasRequest {
  tope_anio: number;
  tope_mes: number;
  tope_consecutivos: number;
  antiguedad_meses: number;
  ventana_dias_atras: number;
  ventana_dias_adelante: number;
  cita_legal?: string | null;
}
