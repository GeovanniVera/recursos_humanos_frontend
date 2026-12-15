const FORMATO_FECHA = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const FORMATO_FECHA_LOCAL = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const FORMATO_FECHA_HORA = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Formats an ISO date (`YYYY-MM-DD`) or timestamp into human-readable Spanish. */
export function formatearFechaLegible(
  valor: string | null | undefined,
  incluirHora = false,
): string {
  if (!valor) return 'N/D';
  const limpio = valor.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    const fechaUtc = new Date(`${limpio}T00:00:00Z`);
    return Number.isNaN(fechaUtc.getTime()) ? valor : FORMATO_FECHA.format(fechaUtc);
  }
  const fecha = new Date(limpio);
  if (Number.isNaN(fecha.getTime())) return valor;
  return incluirHora ? FORMATO_FECHA_HORA.format(fecha) : FORMATO_FECHA_LOCAL.format(fecha);
}
