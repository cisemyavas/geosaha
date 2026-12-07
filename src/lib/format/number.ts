/**
 * Turkish number formatting: '.' groups thousands, ',' marks decimals.
 * Written by hand because Hermes ships a trimmed Intl and `toLocaleString`
 * cannot be relied on across devices.
 */
export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '—';

  const negative = value < 0;
  const fixed = Math.abs(value).toFixed(decimals);
  const [wholePart = '0', fractionPart] = fixed.split('.');

  const grouped = wholePart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const text = fractionPart ? `${grouped},${fractionPart}` : grouped;

  return negative ? `-${text}` : text;
}

/**
 * File size for the export preview: `842 B`, `12,4 KB`, `3,07 MB`.
 *
 * Decimal units (1 KB = 1000 B), matching what Android and iOS show the
 * surveyor elsewhere, so the number here agrees with the file manager.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1000) return `${formatNumber(bytes)} B`;
  if (bytes < 1000 * 1000) return `${formatNumberCompact(bytes / 1000, 1)} KB`;
  return `${formatNumberCompact(bytes / (1000 * 1000), 2)} MB`;
}

/** Trims trailing zeros, so 8,50 reads as 8,5 and 8,00 as 8. */
export function formatNumberCompact(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(maxDecimals));
  const decimals = Number.isInteger(rounded)
    ? 0
    : (rounded.toString().split('.')[1]?.length ?? 0);
  return formatNumber(rounded, decimals);
}
