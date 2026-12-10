const currencySymbols = new Map([
  ['PEN', 'S/'],
  ['EUR', '€'],
  ['USD', 'US$'],
]);
const amountFormat = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });

/** Precio para el público: sin importe o 0 se lee «Gratis». */
export function isFreePrice(value: number | null | undefined): value is null | undefined {
  return value == null || value === 0;
}

export function formatDisplayPrice(
  value: number | string | null | undefined,
  currency: string | null | undefined,
): string {
  if (value == null || (typeof value === 'string' && value.trim() === '')) {
    return '';
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return '';
  }
  const code = currency?.trim().toUpperCase() || 'PEN';
  const symbol = currencySymbols.get(code) ?? code;
  return `${symbol} ${amountFormat.format(amount)}`;
}
