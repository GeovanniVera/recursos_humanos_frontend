import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { VerificarQrResponse } from './comprobante-qr.models';

@Injectable({ providedIn: 'root' })
export class ComprobanteQrService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1`;

  verificarToken(token: string): Observable<VerificarQrResponse> {
    return this.http.get<VerificarQrResponse>(`${this.baseUrl}/verificar/${token}`);
  }

  descargarPdfPorToken(token: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/verificar/${encodeURIComponent(token)}/pdf`, {
      responseType: 'blob',
    });
  }
}
