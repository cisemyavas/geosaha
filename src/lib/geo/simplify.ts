import { toLocalMeters, type LatLng } from './coordinates';

/**
 * Douglas–Peucker with a tolerance in metres.
 *
 * Written here rather than using `@turf/simplify`, whose tolerance is in
 * degrees — a degree of longitude shrinks with latitude, so the same number
 * would simplify differently in different places.
 *
 * `lockedIndices` are never removed. The walk's start point and every pin the
 * surveyor dropped are locked, so simplification cannot discard a corner they
 * deliberately marked.
 */
export function simplifyPathMeters<T extends LatLng>(
  points: readonly T[],
  toleranceM: number,
  lockedIndices: readonly number[] = [],
): T[] {
  if (points.length <= 2 || toleranceM <= 0) return [...points];

  const origin = points[0];
  if (!origin) return [...points];

  // Project once: Douglas–Peucker needs planar distances, and the span of a
  // surveyed area is small enough for a local tangent plane.
  const planar = points.map((point) => toLocalMeters(point, origin));

  // Locked points split the path into spans simplified independently, which
  // is what keeps them in the result.
  const anchors = new Set<number>([0, points.length - 1]);
  for (const index of lockedIndices) {
    if (index > 0 && index < points.length - 1) anchors.add(index);
  }
  const boundaries = [...anchors].sort((a, b) => a - b);

  const keep = new Set<number>(boundaries);
  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const from = boundaries[i];
    const to = boundaries[i + 1];
    if (from === undefined || to === undefined) continue;
    collectKept(planar, from, to, toleranceM, keep);
  }

  return [...keep]
    .sort((a, b) => a - b)
    .map((index) => points[index])
    .filter((point): point is T => point !== undefined);
}

type Planar = { east: number; north: number };

function collectKept(
  planar: readonly Planar[],
  from: number,
  to: number,
  toleranceM: number,
  keep: Set<number>,
): void {
  if (to - from < 2) return;

  const start = planar[from];
  const end = planar[to];
  if (!start || !end) return;

  let farthestIndex = -1;
  let farthestDistance = 0;

  for (let index = from + 1; index < to; index += 1) {
    const point = planar[index];
    if (!point) continue;
    const distance = perpendicularDistance(point, start, end);
    if (distance > farthestDistance) {
      farthestDistance = distance;
      farthestIndex = index;
    }
  }

  if (farthestIndex === -1 || farthestDistance <= toleranceM) return;

  keep.add(farthestIndex);
  collectKept(planar, from, farthestIndex, toleranceM, keep);
  collectKept(planar, farthestIndex, to, toleranceM, keep);
}

/** Distance from `point` to the segment `start`–`end`, in metres. */
function perpendicularDistance(
  point: Planar,
  start: Planar,
  end: Planar,
): number {
  const dx = end.east - start.east;
  const dy = end.north - start.north;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(point.east - start.east, point.north - start.north);
  }

  // Clamped projection, so a point beyond an endpoint measures to that
  // endpoint rather than to the infinite line.
  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.east - start.east) * dx + (point.north - start.north) * dy) /
        lengthSquared,
    ),
  );

  return Math.hypot(
    point.east - (start.east + t * dx),
    point.north - (start.north + t * dy),
  );
}
