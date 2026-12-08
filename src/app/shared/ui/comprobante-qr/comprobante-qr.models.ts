export type TipoTramiteQr = 'justificacion' | 'dia-economico';

export interface FormatoUnicoData {
  tipo_tramite: 'justificacion' | 'dia_economico';
  folio: string;
  estado: string;
  fecha_solicitud: string | null;
  fecha_respuesta: string | null;
  observaciones_admin: string | null;
  autorizador: string;
  trabajador: {
    nombre: string | null;
    num_empleado: string | null;
    adscripcion: string;
    puesto: string;
    categoria: string | null;
  };
  fecha_incidencia?: string | null;
  tipo_incidencia?: string;
  motivo?: string;
  lugar_comision?: string | null;
  curso_lugar_nombre?: string | null;
  especificar_otro?: string | null;
  notas?: string | null;
  nombre_tramite?: string;
  fecha_solicitada?: string | null;
}

export interface GenerarQrResponse {
  data: {
    token: string;
    datos_hash: string;
    expira_en: string;
    ttl_segundos: number;
    formato: FormatoUnicoData;
  };
}

export interface VerificarQrResponse {
  valido: boolean;
  motivo?: string;
  message: string;
  data?: {
    token?: string;
    folio?: string;
    datos_hash: string;
    expira_en?: string;
    estado_actual?: string;
    formato?: FormatoUnicoData;
  };
}
