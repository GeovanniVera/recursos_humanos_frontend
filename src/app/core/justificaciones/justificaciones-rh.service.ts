import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  FiltrosJustificacionesRh,
  JustificacionRhItem,
  ListadoJustificacionesRhResponse,
} from './justificaciones-rh.models';

@Injectable({ providedIn: 'root' })
export class JustificacionesRhService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/rh/justificaciones`;

  listar(filtros: FiltrosJustificacionesRh = {}): Observable<ListadoJustificacionesRhResponse> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filtros)) {
      if (v !== undefined && v !== null && v !== '') {
        params = params.set(k, String(v));
      }
    }
    return this.http.get<ListadoJustificacionesRhResponse>(this.baseUrl, { params });
  }

  descargarPdf(folio: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${encodeURIComponent(folio)}/pdf`, {
      responseType: 'blob',
    });
  }

  resolver(
    id: number,
    accion: 'aprobar' | 'rechazar' | 'cancelar',
    observaciones_admin?: string | null,
  ): Observable<JustificacionRhItem> {
    return this.http
      .patch<{ data: JustificacionRhItem }>(`${this.baseUrl}/${id}/resolver`, {
        accion,
        observaciones_admin: observaciones_admin ?? null,
      })
      .pipe(map((res) => res.data));
  }
}
