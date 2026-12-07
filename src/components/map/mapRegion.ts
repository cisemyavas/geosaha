import type { Region } from 'react-native-maps';

import type { LatLng } from '@/lib/geo';

/**
 * Roughly 300 m of latitude: close enough that a park parcel fills the screen
 * but the surveyor can still see the surrounding streets to orient themselves.
 */
export const PARCEL_LATITUDE_DELTA = 0.0027;

/** Keeps a fitted region from collapsing onto a single point. */
const MIN_DELTA = 0.0008;

/** Leaves a margin so markers are not glued to the screen edge. */
const FIT_PADDING_FACTOR = 1.6;

export function regionAround(
  coord: LatLng,
  latitudeDelta: number = PARCEL_LATITUDE_DELTA,
): Region {
  return {
    latitude: coord.latitude,
    longitude: coord.longitude,
    latitudeDelta,
    // Longitude degrees shrink towards the poles, so a square view needs a
    // wider longitude span than latitude span.
    longitudeDelta: latitudeDelta / Math.cos((coord.latitude * Math.PI) / 180),
  };
}

/** Smallest region containing every point, with margin. Null if given none. */
export function regionForPoints(points: readonly LatLng[]): Region | null {
  const first = points[0];
  if (!first) return null;

  let minLat = first.latitude;
  let maxLat = first.latitude;
  let minLng = first.longitude;
  let maxLng = first.longitude;

  for (const point of points) {
    if (point.latitude < minLat) minLat = point.latitude;
    if (point.latitude > maxLat) maxLat = point.latitude;
    if (point.longitude < minLng) minLng = point.longitude;
    if (point.longitude > maxLng) maxLng = point.longitude;
  }

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(MIN_DELTA, (maxLat - minLat) * FIT_PADDING_FACTOR),
    longitudeDelta: Math.max(MIN_DELTA, (maxLng - minLng) * FIT_PADDING_FACTOR),
  };
}
