import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

/** Türkiye has been on a fixed UTC+3 with no daylight saving since 2016. */
export const TURKEY_UTC_OFFSET_HOURS = 3;
export const TURKEY_UTC_OFFSET_LABEL = '+03:00';

const MS_PER_HOUR = 3_600_000;

type DateParts = {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
};

/**
 * Reads an ISO UTC timestamp as Türkiye wall-clock parts.
 *
 * Shifting the epoch and then reading UTC getters keeps the result independent
 * of the phone's own time zone — a surveyor abroad still sees the local time
 * the measurement was taken.
 */
export function toTurkeyParts(isoUtc: string): DateParts | null {
  const epochMs = Date.parse(isoUtc);
  if (Number.isNaN(epochMs)) return null;

  const shifted = new Date(epochMs + TURKEY_UTC_OFFSET_HOURS * MS_PER_HOUR);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  };
}

/** A Date whose *local* fields hold Türkiye wall-clock values, for date-fns. */
function toLocalProxy(isoUtc: string): Date | null {
  const parts = toTurkeyParts(isoUtc);
  if (!parts) return null;
  return new Date(
    parts.year,
    parts.month,
    parts.day,
    parts.hours,
    parts.minutes,
    parts.seconds,
  );
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

/**
 * ISO 8601 carrying the +03:00 offset, as the GeoJSON export requires:
 * `2026-12-03T12:14:05+03:00`.
 */
export function toOffsetIso(isoUtc: string): string | null {
  const parts = toTurkeyParts(isoUtc);
  if (!parts) return null;
  const date = `${parts.year}-${pad(parts.month + 1)}-${pad(parts.day)}`;
  const time = `${pad(parts.hours)}:${pad(parts.minutes)}:${pad(parts.seconds)}`;
  return `${date}T${time}${TURKEY_UTC_OFFSET_LABEL}`;
}

/** e.g. "3 Ara 2026 12:14". */
export function formatDateTime(isoUtc: string): string {
  const proxy = toLocalProxy(isoUtc);
  if (!proxy) return '—';
  return format(proxy, 'd MMM yyyy HH:mm', { locale: tr });
}

/** e.g. "3 Aralık 2026". */
export function formatDateLong(isoUtc: string): string {
  const proxy = toLocalProxy(isoUtc);
  if (!proxy) return '—';
  return format(proxy, 'd MMMM yyyy', { locale: tr });
}

/** e.g. "12:14". */
export function formatTime(isoUtc: string): string {
  const parts = toTurkeyParts(isoUtc);
  if (!parts) return '—';
  return `${pad(parts.hours)}:${pad(parts.minutes)}`;
}

/** Compact stamp for file names: `20261203-1223`. */
export function formatFileTimestamp(isoUtc: string): string {
  const parts = toTurkeyParts(isoUtc);
  if (!parts) return '00000000-0000';
  return `${parts.year}${pad(parts.month + 1)}${pad(parts.day)}-${pad(parts.hours)}${pad(parts.minutes)}`;
}
