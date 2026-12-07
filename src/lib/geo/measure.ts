import { area } from '@turf/area';

import { distanceM, median, toClosedRing, type LatLng } from './coordinates';

/** Every point of a measurement, part after part. */
export function allPoints<T>(shape: {
  parts: readonly { points: readonly T[] }[];
}): T[] {
  return shape.parts.flatMap((part) => part.points);
}

/**
 * The figure exported as "average accuracy". The median, not the mean: one
 * bad fix should not drag the number used to judge whether the measurement is
 * trustworthy.
 */
export function medianAccuracyM(
  readings: readonly { accuracyM: number | null }[],
): number | null {
  const accuracies = readings
    .map((reading) => reading.accuracyM)
    .filter((value): value is number => typeof value === 'number');
  return accuracies.length > 0 ? median(accuracies) : null;
}

/** Polygon area in square metres. Returns 0 for fewer than 3 points. */
export function polygonAreaM2(points: readonly LatLng[]): number {
  const ring = toClosedRing(points);
  if (ring.length === 0) return 0;
  return area({ type: 'Polygon', coordinates: [ring] });
}

/** Edge lengths in metres, closing the last point back to the first. */
export function edgeLengthsM(points: readonly LatLng[]): number[] {
  if (points.length < 2) return [];
  const edges: number[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    if (current && next) {
      edges.push(distanceM(current, next));
    }
  }
  return edges;
}
