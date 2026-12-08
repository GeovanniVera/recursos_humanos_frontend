import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  GenerarQrResponse,
  TipoTramiteQr,
  VerificarQrResponse,
} from './comprobante-qr.models';

@Injectable({ providedIn: 'root' })
export class ComprobanteQrService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1`;

  generarQr(tipo: TipoTramiteQr, id: number): Observable<GenerarQrResponse['data']> {
    return this.http
      .post<GenerarQrResponse>(`${this.baseUrl}/comprobantes/${tipo}/${id}/qr`, {})
      .pipe(map((res) => res.data));
  }

  verificarToken(token: string): Observable<VerificarQrResponse> {
    return this.http.get<VerificarQrResponse>(`${this.baseUrl}/verificar/${token}`);
  }
}
