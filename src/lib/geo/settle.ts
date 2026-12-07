import { averageSamples, type GpsSample } from './average';
import { distanceM } from './coordinates';

/** Below this many readings nothing can be said about a settled fix. */
export const SETTLE_MIN_READINGS = 6;

/** The newest readings compared against the whole burst to spot drift. */
export const SETTLE_RECENT_READINGS = 4;

/**
 * How far the newest readings may sit from the whole burst's average before
 * the fix counts as still moving. A phone that has just arrived at a corner
 * often drifts several metres over its first seconds; this catches it.
 */
export const SETTLE_DRIFT_M = 2;

export type SettleReason = 'tooFew' | 'poorAccuracy' | 'drifting';

export type SettleCheck =
  | { settled: true; reason: null }
  | { settled: false; reason: SettleReason };

/**
 * Whether a burst of readings taken standing on one spot has settled: enough
 * of them, accurate enough, and no longer drifting.
 */
export function checkSettled(
  samples: readonly GpsSample[],
  accuracyThresholdM: number,
): SettleCheck {
  if (samples.length < SETTLE_MIN_READINGS) {
    return { settled: false, reason: 'tooFew' };
  }

  const whole = averageSamples(samples, { accuracyThresholdM });
  if (!whole || whole.accuracyM > accuracyThresholdM) {
    return { settled: false, reason: 'poorAccuracy' };
  }

  const recent = averageSamples(samples.slice(-SETTLE_RECENT_READINGS), {
    accuracyThresholdM,
  });
  if (!recent || distanceM(whole, recent) > SETTLE_DRIFT_M) {
    return { settled: false, reason: 'drifting' };
  }

  return { settled: true, reason: null };
}
