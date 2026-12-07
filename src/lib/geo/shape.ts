import { toLocalMeters, type LatLng } from './coordinates';

export type BoxPoint = { x: number; y: number };

/**
 * Projects a polygon into a square box for the list card's shape preview.
 *
 * The aspect ratio is preserved and the shape is centred, so a long thin strip
 * still looks like a long thin strip. Without that, every parcel would be
 * stretched to fill the box and the previews would all look alike — which is
 * the one thing the preview exists to prevent.
 *
 * `y` is flipped, because north is up on a map and down in screen coordinates.
 */
export function projectToBox(
  points: readonly LatLng[],
  size: number,
  padding = 2,
): BoxPoint[] {
  const origin = points[0];
  if (!origin || points.length < 2) return [];

  const planar = points.map((point) => toLocalMeters(point, origin));

  let minEast = planar[0]!.east;
  let maxEast = planar[0]!.east;
  let minNorth = planar[0]!.north;
  let maxNorth = planar[0]!.north;

  for (const { east, north } of planar) {
    if (east < minEast) minEast = east;
    if (east > maxEast) maxEast = east;
    if (north < minNorth) minNorth = north;
    if (north > maxNorth) maxNorth = north;
  }

  const width = maxEast - minEast;
  const height = maxNorth - minNorth;
  const span = Math.max(width, height);
  const usable = size - padding * 2;

  // A degenerate shape has no span to scale by; drawing it in the middle is
  // the only honest option.
  if (span <= 0 || usable <= 0) {
    return planar.map(() => ({ x: size / 2, y: size / 2 }));
  }

  const scale = usable / span;
  // Centre the shorter axis inside the box.
  const offsetX = padding + (usable - width * scale) / 2;
  const offsetY = padding + (usable - height * scale) / 2;

  return planar.map(({ east, north }) => ({
    x: offsetX + (east - minEast) * scale,
    y: offsetY + (maxNorth - north) * scale,
  }));
}

/**
 * Projects several shapes into one box with a shared scale, so the parts of a
 * region keep their real sizes and their places relative to each other.
 */
export function projectPartsToBox(
  parts: readonly (readonly LatLng[])[],
  size: number,
  padding = 2,
): BoxPoint[][] {
  const projected = projectToBox(parts.flat(), size, padding);
  const result: BoxPoint[][] = [];
  let offset = 0;
  for (const part of parts) {
    result.push(projected.slice(offset, offset + part.length));
    offset += part.length;
  }
  return result;
}

/** Closed SVG path for the projected shape, or null if there is nothing to draw. */
export function toSvgPath(points: readonly BoxPoint[]): string | null {
  const first = points[0];
  if (!first || points.length < 3) return null;

  const segments = points
    .slice(1)
    .map((point) => `L ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');

  return `M ${first.x.toFixed(2)} ${first.y.toFixed(2)} ${segments} Z`;
}
