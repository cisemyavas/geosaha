import { centroid, toLocalMeters, type LatLng } from './coordinates';

export type QuadOrderResult<T extends LatLng> = {
  points: T[];
  /** True when the input order was crossed and had to be fixed. */
  reordered: boolean;
};

/**
 * Puts corners into a non-self-crossing order by sorting them by angle around
 * their centroid.
 *
 * Marking corners diagonally produces a bow-tie polygon whose area is wrong;
 * sorting by angle always yields a simple ring. The caller tells the surveyor
 * when `reordered` is true, so the fix is never silent.
 */
export function orderCornersByAngle<T extends LatLng>(
  points: readonly T[],
): QuadOrderResult<T> {
  if (points.length < 3) return { points: [...points], reordered: false };

  const origin = centroid(points);

  const withAngle = points.map((point, index) => {
    const { east, north } = toLocalMeters(point, origin);
    return { point, index, angle: Math.atan2(north, east) };
  });

  withAngle.sort((a, b) => a.angle - b.angle);

  // Rotate so the point that was first stays first, keeping the start corner
  // where the surveyor put it.
  const firstPosition = withAngle.findIndex((entry) => entry.index === 0);
  const rotated =
    firstPosition > 0
      ? [...withAngle.slice(firstPosition), ...withAngle.slice(0, firstPosition)]
      : withAngle;

  const orderedIndices = rotated.map((entry) => entry.index);
  const reordered = orderedIndices.some((value, index) => value !== index);

  return { points: rotated.map((entry) => entry.point), reordered };
}
