import type { GpsSample } from './average';
import { distanceM, type LatLng } from './coordinates';

/**
 * Faster than this between two readings is a GPS jump, not the surveyor: a
 * brisk walk is under 2 m/s, and the allowance also covers both readings'
 * reported error.
 */
export const MAX_WALK_SPEED_MPS = 3;

/**
 * How fast the true position is assumed to wander between readings, in m/s.
 * Larger follows the walker more closely; smaller smooths more but cuts
 * corners. At 3 m/s a ±3 m fix lags about a metre at walking pace.
 */
export const SMOOTH_SPEED_MPS = 3;

/** Stands in for a missing accuracy, so such a reading moves the estimate little. */
const ASSUMED_ACCURACY_M = 50;

/** The filter's current estimate. */
export type SmoothState = LatLng & {
  /** Uncertainty of the estimate, in square metres. */
  varianceM2: number;
  /** Epoch milliseconds of the last reading folded in. */
  timestamp: number;
};

function accuracyOf(reading: GpsSample): number {
  const { accuracyM } = reading;
  return accuracyM !== null && Number.isFinite(accuracyM) && accuracyM > 0
    ? accuracyM
    : ASSUMED_ACCURACY_M;
}

/**
 * True when `reading` is farther from `reference` than a walker could get in
 * the time between them, after allowing for both positions' error. Because
 * the allowance grows with time, a real move is accepted a few seconds later
 * even if the reference itself was off.
 */
export function isJump(
  reading: GpsSample,
  reference: SmoothState | null,
  maxSpeedMps: number = MAX_WALK_SPEED_MPS,
): boolean {
  if (!reference) return false;
  const elapsedS = Math.max(0, (reading.timestamp - reference.timestamp) / 1000);
  const allowanceM =
    maxSpeedMps * elapsedS + accuracyOf(reading) + Math.sqrt(reference.varianceM2);
  return distanceM(reading, reference) > allowanceM;
}

/**
 * Folds one reading into the estimate: a one-dimensional Kalman filter applied
 * to latitude and longitude alike. Each reading counts by its reported
 * accuracy, so a ±15 m reading barely moves a ±3 m estimate while a good one
 * pulls it most of the way.
 */
export function smoothFix(
  state: SmoothState | null,
  reading: GpsSample,
  speedMps: number = SMOOTH_SPEED_MPS,
): SmoothState {
  const measurementVariance = accuracyOf(reading) ** 2;

  if (!state) {
    return {
      latitude: reading.latitude,
      longitude: reading.longitude,
      varianceM2: measurementVariance,
      timestamp: reading.timestamp,
    };
  }

  const elapsedS = Math.max(0, (reading.timestamp - state.timestamp) / 1000);
  const predicted = state.varianceM2 + elapsedS * speedMps ** 2;
  const gain = predicted / (predicted + measurementVariance);

  return {
    latitude: state.latitude + gain * (reading.latitude - state.latitude),
    longitude: state.longitude + gain * (reading.longitude - state.longitude),
    varianceM2: (1 - gain) * predicted,
    timestamp: Math.max(state.timestamp, reading.timestamp),
  };
}
