import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DiaEconomicoRhItem,
  FiltrosDiasEconomicosRh,
  ListadoDiasEconomicosRhResponse,
} from './dias-economicos-rh.models';

@Injectable({ providedIn: 'root' })
export class DiasEconomicosRhService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/rh/dias-economicos`;

  listar(filtros: FiltrosDiasEconomicosRh = {}): Observable<ListadoDiasEconomicosRhResponse> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filtros)) {
      if (v !== undefined && v !== null && v !== '') {
        params = params.set(k, String(v));
      }
    }
    return this.http.get<ListadoDiasEconomicosRhResponse>(this.baseUrl, { params });
  }

  resolver(
    id: number,
    accion: 'autorizar' | 'rechazar' | 'cancelar',
    observaciones_admin?: string | null,
  ): Observable<DiaEconomicoRhItem> {
    return this.http
      .patch<{ data: DiaEconomicoRhItem }>(`${this.baseUrl}/${id}/resolver`, {
        accion,
        observaciones_admin: observaciones_admin ?? null,
      })
      .pipe(map((res) => res.data));
  }
}
