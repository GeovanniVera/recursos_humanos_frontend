import { Component, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SafeHtml } from '@angular/platform-browser';
import { fechaCorta, formatFileSize } from '../../../core/mensajeria/mensajeria-token.helper';
import {
  ComunicadoArchivo,
  ComunicadoDestinatarioDto,
  ComunicadoDto,
  DestinatarioComunicadoConteos,
  EstatusDestinatario,
} from '../../../core/mensajeria/mensajeria.models';
import { TemporadaService } from '../../../core/theme/temporada.service';
import { AlertBanner } from '../../../shared/ui/alert-banner/alert-banner.component';

@Component({
  selector: 'app-comunicado-carta',
  imports: [FormsModule, AlertBanner],
  templateUrl: './comunicado-carta.component.html',
  styleUrl: './comunicado-carta.component.scss',
})
export class ComunicadoCartaComponent {
  readonly temporada = inject(TemporadaService);

  readonly item = input.required<ComunicadoDto>();
  readonly modoTexto = input.required<string>();
  readonly fechaEnvioTexto = input.required<string>();
  readonly porcentajeExito = input<number>(0);
  readonly previewSubject = input.required<string>();
  readonly previewBodySafe = input.required<SafeHtml>();

  readonly mostrarAcuse = input(true);
  readonly mostrarRefrescar = input(true);

  readonly destinatarios = input<readonly ComunicadoDestinatarioDto[]>([]);
  readonly destConteos = input<DestinatarioComunicadoConteos>({
    total: 0,
    enviados: 0,
    fallidos: 0,
    pendientes: 0,
  });
  readonly destFiltro = input<EstatusDestinatario | 'TODOS'>('TODOS');
  readonly destBuscar = input<string>('');
  readonly destCargando = input<boolean>(false);
  readonly destError = input<string | null>(null);
  readonly destPagina = input<number>(1);
  readonly destTotalPaginas = input<number>(1);
  readonly destTotal = input<number>(0);

  readonly puedeReintentar = input(false);
  readonly reintentando = input(false);
  readonly cargandoDetalle = input(false);

  readonly cerrar = output<void>();
  readonly refrescar = output<void>();
  readonly filtrarDest = output<EstatusDestinatario | 'TODOS'>();
  readonly buscarDest = output<string>();
  readonly cambiarPaginaDest = output<number>();
  readonly descargarArchivo = output<ComunicadoArchivo>();
  readonly reintentar = output<void>();

  readonly filtrosDest: readonly { id: EstatusDestinatario | 'TODOS'; label: string }[] = [
    { id: 'TODOS', label: 'Todos' },
    { id: 'ENVIADO', label: 'Enviados' },
    { id: 'FALLIDO', label: 'Fallidos' },
    { id: 'PEND', label: 'Pendientes' },
  ];

  readonly esIndividual = computed(
    () => this.mostrarAcuse() && this.item().total_destinatarios === 1,
  );
  readonly unicoDestinatario = computed(() =>
    this.esIndividual() ? (this.destinatarios()[0] ?? null) : null,
  );

  readonly folioCorto = computed(() => (this.item().folio ?? '').slice(-4) || 'UTN');

  readonly estadoClase = computed<'ok' | 'err' | 'wait'>(() => {
    const it = this.item();
    if (it.status === 'BORR' || it.status === 'PEND_AUT') {
      return 'wait';
    }
    if (it.status === 'RECHAZADO') {
      return 'err';
    }
    if (it.fallidos > 0 && it.enviados === 0 && it.status === 'FALLIDO') {
      return 'err';
    }
    if (it.status !== 'COMPLET' && it.status !== 'FALLIDO') {
      return 'wait';
    }
    if (it.fallidos > 0) {
      return 'err';
    }
    return 'ok';
  });

  readonly selloEsEspecial = computed(
    () => this.estadoClase() === 'ok' && this.temporada.selloEspecialActivo(),
  );

  readonly selloIcono = computed(() =>
    this.selloEsEspecial() ? this.temporada.selloActivo().icono : 'UTN',
  );

  readonly selloEtiqueta = computed(() =>
    this.selloEsEspecial() ? this.temporada.selloActivo().etiqueta : 'RH',
  );

  readonly estadoMatasellos = computed(() => {
    const it = this.item();
    if (it.status === 'BORR') {
      return 'BORRADOR';
    }
    if (it.status === 'PEND_AUT') {
      return 'POR AUTORIZAR';
    }
    if (it.status === 'RECHAZADO') {
      return 'RECHAZADO';
    }
    if (it.fallidos > 0) {
      return `${it.fallidos} FALLIDOS`;
    }
    if (it.status !== 'COMPLET' && it.status !== 'FALLIDO') {
      return 'EN CURSO';
    }
    return this.selloEsEspecial() ? this.temporada.selloActivo().matasellos : 'ENVIADO';
  });

  readonly anchoOk = computed(() => this.porcentaje(this.destConteos().enviados));
  readonly anchoErr = computed(() => this.porcentaje(this.destConteos().fallidos));
  readonly anchoWait = computed(() => this.porcentaje(this.destConteos().pendientes));

  contadorDe(id: EstatusDestinatario | 'TODOS'): number {
    const c = this.destConteos();
    switch (id) {
      case 'ENVIADO':
        return c.enviados;
      case 'FALLIDO':
        return c.fallidos;
      case 'PEND':
        return c.pendientes;
      default:
        return c.total;
    }
  }

  claseTag(status: EstatusDestinatario): 'ok' | 'err' | 'wait' {
    switch (status) {
      case 'ENVIADO':
        return 'ok';
      case 'FALLIDO':
        return 'err';
      default:
        return 'wait';
    }
  }

  archivoExpirado(arch: ComunicadoArchivo): boolean {
    return arch.estado === 'ELIMINADO' || arch.esta_disponible === false;
  }

  formatBytes(bytes: number): string {
    return formatFileSize(bytes);
  }

  fechaHoraTexto(iso: string | null | undefined): string {
    return fechaCorta(iso ?? null);
  }

  private porcentaje(n: number): number {
    const total = this.destConteos().total;
    if (total <= 0) {
      return 0;
    }
    return Math.min(100, Math.round((n / total) * 100));
  }
}
