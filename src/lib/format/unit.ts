import { formatNumber, formatNumberCompact } from './number';

/** Whole metres, for live readouts like "Başlangıca 42 m". */
export function formatDistanceShort(metres: number): string {
  if (!Number.isFinite(metres)) return '—';
  return formatNumber(Math.round(metres), 0);
}

/** GPS accuracy, e.g. "±3,2". */
export function formatAccuracy(accuracyM: number | null): string {
  if (accuracyM === null || !Number.isFinite(accuracyM)) return '—';
  return formatNumberCompact(accuracyM, 1);
}
