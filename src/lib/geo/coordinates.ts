/** Mean Earth radius used by Turf, kept here so our maths agrees with it. */
export const EARTH_RADIUS_M = 6371008.8;

/** Structurally compatible with `Point` and `TrackPoint` from the domain. */
export type LatLng = {
  latitude: number;
  longitude: number;
};

/** GeoJSON position: `[longitude, latitude]`. */
export type Position = [number, number];

/** GeoJSON coordinates carry 7 decimals, about 1 cm. */
export const COORDINATE_DECIMALS = 7;

export function roundCoordinate(value: number): number {
  const factor = 10 ** COORDINATE_DECIMALS;
  return Math.round(value * factor) / factor;
}

const DEG_TO_RAD = Math.PI / 180;

/** Great-circle distance in metres. */
export function distanceM(a: LatLng, b: LatLng): number {
  const lat1 = a.latitude * DEG_TO_RAD;
  const lat2 = b.latitude * DEG_TO_RAD;
  const dLat = lat2 - lat1;
  const dLng = (b.longitude - a.longitude) * DEG_TO_RAD;

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function toPosition(point: LatLng): Position {
  return [roundCoordinate(point.longitude), roundCoordinate(point.latitude)];
}

/**
 * Builds a GeoJSON linear ring: positions in order, first repeated at the end.
 * Returns an empty array for fewer than 3 points, which cannot form a ring.
 * `position` rounds each point; the closing check compares the rounded values.
 */
export function toClosedRing(
  points: readonly LatLng[],
  position: (point: LatLng) => Position = toPosition,
): Position[] {
  if (points.length < 3) return [];
  const ring = points.map((point) => position(point));
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (!first || !last) return [];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0], first[1]]);
  }
  return ring;
}

/** Arithmetic mean position. Safe for the few-metre spans this app measures. */
export function centroid(points: readonly LatLng[]): LatLng {
  if (points.length === 0) return { latitude: 0, longitude: 0 };
  let latSum = 0;
  let lngSum = 0;
  for (const point of points) {
    latSum += point.latitude;
    lngSum += point.longitude;
  }
  return {
    latitude: latSum / points.length,
    longitude: lngSum / points.length,
  };
}

/**
 * Projects to local metres relative to `origin`: east/north offsets.
 * Accurate over the short distances a surveyed area spans, and it lets the
 * geometry helpers work in a flat plane.
 */
export function toLocalMeters(
  point: LatLng,
  origin: LatLng,
): { east: number; north: number } {
  const latRad = origin.latitude * DEG_TO_RAD;
  return {
    east:
      (point.longitude - origin.longitude) *
      DEG_TO_RAD *
      EARTH_RADIUS_M *
      Math.cos(latRad),
    north: (point.latitude - origin.latitude) * DEG_TO_RAD * EARTH_RADIUS_M,
  };
}

/**
 * Inverse of `toLocalMeters`: moves a coordinate by a local east/north offset.
 *
 * Uses the same tangent-plane approximation, so a point taken apart by
 * `toLocalMeters` and put back together here lands where it started.
 */
export function offsetByMeters(
  origin: LatLng,
  east: number,
  north: number,
): LatLng {
  const latRad = origin.latitude * DEG_TO_RAD;
  return {
    latitude: origin.latitude + north / (DEG_TO_RAD * EARTH_RADIUS_M),
    longitude:
      origin.longitude +
      east / (DEG_TO_RAD * EARTH_RADIUS_M * Math.cos(latRad)),
  };
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? 0;
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}
