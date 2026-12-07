import { kinks } from '@turf/kinks';

import { toClosedRing, toLocalMeters, type LatLng, type Position } from './coordinates';
import { edgeLengthsM, polygonAreaM2 } from './measure';

/** Minimum area that counts as a real measurement. */
export const MIN_AREA_M2 = 1;
/** Above this, the area is suspiciously large for a park plot. */
export const LARGE_AREA_M2 = 1_000_000;
/** Quad corners closer together than this are almost certainly a mistake. */
export const MIN_CORNER_GAP_M = 1;
/** Below this ratio of area to perimeter², the shape is a sliver. */
export const MIN_THINNESS_RATIO = 0.005;

export type ValidationCode =
  | 'tooFewPoints'
  | 'selfIntersecting'
  | 'areaTooSmall'
  | 'cornersTooClose'
  | 'veryThinShape'
  | 'lowAccuracyPoints'
  | 'areaVeryLarge';

export type ValidationIssue = {
  code: ValidationCode;
  /** Self-intersection positions, so the map can mark them in red. */
  intersections?: Position[];
  /** How many points fall below the accuracy threshold. */
  count?: number;
};

export type ValidationResult = {
  /** Blocking problems. The measurement cannot be saved while any remain. */
  errors: ValidationIssue[];
  /** Non-blocking. The surveyor may confirm and save anyway. */
  warnings: ValidationIssue[];
};

export type ValidatePolygonInput = {
  points: readonly LatLng[];
  mode: 'quad' | 'free';
  /** Accuracy per point, aligned with `points`; null where unknown. */
  accuracies?: readonly (number | null)[];
  /** Accuracy threshold from settings, in metres. */
  accuracyThresholdM: number;
};

/**
 * Checks a finished polygon against the spec's error and warning table.
 *
 * Errors block saving; warnings only ask for confirmation. Both are returned
 * so the screen can show everything at once instead of one problem at a time.
 */
export function validatePolygon(
  input: ValidatePolygonInput,
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const { points, mode } = input;

  if (points.length < 3) {
    return { errors: [{ code: 'tooFewPoints' }], warnings };
  }

  const ring = toClosedRing(points);
  const intersections = findSelfIntersections(ring);
  if (intersections.length > 0) {
    errors.push({ code: 'selfIntersecting', intersections });
  }

  const areaM2 = polygonAreaM2(points);
  if (areaM2 < MIN_AREA_M2) {
    errors.push({ code: 'areaTooSmall' });
  }

  if (mode === 'quad') {
    const tooClose = edgeLengthsM(points).some(
      (edge) => edge < MIN_CORNER_GAP_M,
    );
    if (tooClose) {
      errors.push({ code: 'cornersTooClose' });
    }
  }

  if (areaM2 >= MIN_AREA_M2 && isVeryThin(points, areaM2)) {
    warnings.push({ code: 'veryThinShape' });
  }

  const lowAccuracyCount = (input.accuracies ?? []).filter(
    (accuracy) => accuracy !== null && accuracy > input.accuracyThresholdM,
  ).length;
  if (lowAccuracyCount > 0) {
    warnings.push({ code: 'lowAccuracyPoints', count: lowAccuracyCount });
  }

  if (areaM2 > LARGE_AREA_M2) {
    warnings.push({ code: 'areaVeryLarge' });
  }

  return { errors, warnings };
}

export function findSelfIntersections(ring: readonly Position[]): Position[] {
  if (ring.length < 4) return [];

  const found = kinks({ type: 'Polygon', coordinates: [[...ring]] });

  return found.features
    .map((feature) => feature.geometry.coordinates)
    .filter(
      (coordinates): coordinates is Position =>
        Array.isArray(coordinates) &&
        coordinates.length >= 2 &&
        typeof coordinates[0] === 'number' &&
        typeof coordinates[1] === 'number',
    )
    .map(([longitude, latitude]) => [longitude, latitude] as Position);
}

/**
 * Flags slivers using the isoperimetric ratio 4π·area / perimeter²: 1 for a
 * circle, near 0 when the points are almost collinear. Scale-free, so it
 * behaves the same for a small plot and a large one.
 */
function isVeryThin(points: readonly LatLng[], areaM2: number): boolean {
  const origin = points[0];
  if (!origin) return false;

  const planar = points.map((point) => toLocalMeters(point, origin));
  let perimeter = 0;
  for (let index = 0; index < planar.length; index += 1) {
    const current = planar[index];
    const next = planar[(index + 1) % planar.length];
    if (!current || !next) continue;
    perimeter += Math.hypot(next.east - current.east, next.north - current.north);
  }

  if (perimeter === 0) return false;
  return (4 * Math.PI * areaM2) / perimeter ** 2 < MIN_THINNESS_RATIO;
}

/** True when nothing blocks saving. Warnings still need confirmation. */
export function canSave(result: ValidationResult): boolean {
  return result.errors.length === 0;
}
