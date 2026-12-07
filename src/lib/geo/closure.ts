/**
 * The surveyor must get at least this far from the start before closing.
 * The design review of 2026-12-04 lowered it from 20 m for small parcels.
 */
export const MIN_DISTANCE_FROM_START_M = 10;

/** And must have walked at least this far in total. */
export const MIN_WALKED_M = 20;

/**
 * However poor the GPS, the closure radius never grows past this. Kept small:
 * the ring's closing edge is drawn straight, so a wide radius would let the
 * area close well short of the start.
 */
export const MAX_CLOSURE_RADIUS_M = 8;

export type ClosureInput = {
  /** Current distance from the start point, in metres. */
  distanceToStartM: number;
  /** Farthest the surveyor has been from the start during this walk. */
  maxDistanceFromStartM: number;
  /** Total distance walked, in metres. */
  walkedM: number;
  /** Closure radius before widening for poor accuracy, in metres. */
  closureRadiusM: number;
  /** Current GPS accuracy in metres; null when unknown. */
  accuracyM: number | null;
};

export type ClosureBlockReason =
  | 'tooCloseToStart'
  | 'notWalkedEnough'
  | 'notBackAtStart';

export type ClosureResult = {
  allowed: boolean;
  /** Why closing is blocked; null when allowed. */
  reason: ClosureBlockReason | null;
  /** The radius actually applied, after widening for poor accuracy. */
  effectiveRadiusM: number;
};

/**
 * Widens the closure radius when the receiver is imprecise: insisting on 5 m
 * while the fix is ±6 m would make the area hard to close. Capped so it
 * cannot widen without limit.
 */
export function effectiveClosureRadiusM(
  closureRadiusM: number,
  accuracyM: number | null,
): number {
  const accuracyFloor =
    accuracyM !== null && Number.isFinite(accuracyM) ? accuracyM * 2 : 0;
  return Math.min(
    MAX_CLOSURE_RADIUS_M,
    Math.max(closureRadiusM, accuracyFloor),
  );
}

/**
 * Decides whether the area may be closed.
 *
 * All three conditions from the spec must hold: the surveyor went far enough
 * from the start, walked far enough in total, and has come back within the
 * closure radius. The first two stop a stationary tap from producing a
 * degenerate polygon.
 */
export function evaluateClosure(input: ClosureInput): ClosureResult {
  const effectiveRadiusM = effectiveClosureRadiusM(
    input.closureRadiusM,
    input.accuracyM,
  );

  if (input.maxDistanceFromStartM < MIN_DISTANCE_FROM_START_M) {
    return { allowed: false, reason: 'tooCloseToStart', effectiveRadiusM };
  }

  if (input.walkedM < MIN_WALKED_M) {
    return { allowed: false, reason: 'notWalkedEnough', effectiveRadiusM };
  }

  if (input.distanceToStartM > effectiveRadiusM) {
    return { allowed: false, reason: 'notBackAtStart', effectiveRadiusM };
  }

  return { allowed: true, reason: null, effectiveRadiusM };
}
