import { formatNumber } from './number';

/** Decimals shown on screen; the export keeps 7. */
const DISPLAY_DECIMALS = 6;

/** Latitude with a hemisphere letter, e.g. "39,925101° K". */
export function formatLatitude(latitude: number): string {
  if (!Number.isFinite(latitude)) return '—';
  const hemisphere = latitude >= 0 ? 'K' : 'G';
  return `${formatNumber(Math.abs(latitude), DISPLAY_DECIMALS)}° ${hemisphere}`;
}

/** Longitude with a hemisphere letter, e.g. "32,866012° D". */
export function formatLongitude(longitude: number): string {
  if (!Number.isFinite(longitude)) return '—';
  const hemisphere = longitude >= 0 ? 'D' : 'B';
  return `${formatNumber(Math.abs(longitude), DISPLAY_DECIMALS)}° ${hemisphere}`;
}

/** Both parts joined, e.g. "39,925101° K · 32,866012° D". */
export function formatCoordinate(
  latitude: number,
  longitude: number,
): string {
  return `${formatLatitude(latitude)} · ${formatLongitude(longitude)}`;
}

/** Plain decimal pair for copying to the clipboard. */
export function formatCoordinatePlain(
  latitude: number,
  longitude: number,
): string {
  return `${latitude.toFixed(7)}, ${longitude.toFixed(7)}`;
}
