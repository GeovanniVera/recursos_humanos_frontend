import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActualizarReglaDiasRequest,
  CategoriaRegla,
  GuardarReglaCctRequest,
  ReglaCct,
  ReglaDiaEconomico,
} from './reglas.models';

interface ApiDataEnvelope<T> {
  data: T;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class ReglasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/rh`;

  listarReglasCct(): Observable<ReglaCct[]> {
    return this.http
      .get<ApiDataEnvelope<ReglaCct[]>>(`${this.baseUrl}/reglas-cct`)
      .pipe(map((res) => res.data));
  }

  crearReglaCct(payload: GuardarReglaCctRequest): Observable<ReglaCct> {
    return this.http
      .post<ApiDataEnvelope<ReglaCct>>(`${this.baseUrl}/reglas-cct`, payload)
      .pipe(map((res) => res.data));
  }

  actualizarReglaCct(id: number, payload: GuardarReglaCctRequest): Observable<ReglaCct> {
    return this.http
      .put<ApiDataEnvelope<ReglaCct>>(`${this.baseUrl}/reglas-cct/${id}`, payload)
      .pipe(map((res) => res.data));
  }

  cambiarEstadoReglaCct(id: number, activo: boolean): Observable<ReglaCct> {
    return this.http
      .patch<ApiDataEnvelope<ReglaCct>>(`${this.baseUrl}/reglas-cct/${id}/estado`, { activo })
      .pipe(map((res) => res.data));
  }

  listarReglasDiasEconomicos(): Observable<ReglaDiaEconomico[]> {
    return this.http
      .get<ApiDataEnvelope<ReglaDiaEconomico[]>>(`${this.baseUrl}/reglas-dias-economicos`)
      .pipe(map((res) => res.data));
  }

  actualizarReglaDiasEconomicos(
    categoria: CategoriaRegla,
    payload: ActualizarReglaDiasRequest,
  ): Observable<ReglaDiaEconomico> {
    return this.http
      .put<ApiDataEnvelope<ReglaDiaEconomico>>(
        `${this.baseUrl}/reglas-dias-economicos/${categoria}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }
}
