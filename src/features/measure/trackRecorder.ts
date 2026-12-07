import { distanceM, type LatLng } from '@/lib/geo';
import type { TrackPoint } from '@/types/domain';

/** At most one trail point a second, as the spec fixes it. */
export const TRACK_MIN_INTERVAL_MS = 1000;

/**
 * Floor on the move needed before a new point, in metres. Two metres keeps
 * every bend of a park boundary while a surveyor standing still adds nothing:
 * a kilometre's walk is about 500 points.
 */
export const TRACK_MIN_STEP_M = 2;

export type TrackCandidate = LatLng & {
  accuracyM: number | null;
  /** Epoch milliseconds of the reading. */
  timestamp: number;
};

export type TrackRejection =
  | 'tooSoon'
  | 'lowAccuracy'
  | 'tooClose'
  | 'unusable';

export type TrackDecision =
  | { record: true }
  | { record: false; reason: TrackRejection };

/**
 * The step a candidate must clear: two metres, or half the reported accuracy
 * when that is larger. Recording every jitter of a poor fix would inflate the
 * walked distance and leave a polygon that wanders off the real boundary.
 */
export function minStepM(accuracyM: number | null): number {
  if (accuracyM === null || !Number.isFinite(accuracyM)) {
    return TRACK_MIN_STEP_M;
  }
  return Math.max(TRACK_MIN_STEP_M, accuracyM / 2);
}

/**
 * Decides whether a reading joins the walked trail.
 *
 * Three gates: at most one point a second, accuracy inside the threshold, and
 * at least `max(2 m, accuracy / 2)` from the last point.
 * The reason is returned rather than a bare boolean so the screen can say why
 * the trail has stopped growing.
 */
export function evaluateTrackPoint(
  candidate: TrackCandidate,
  last: TrackPoint | null,
  accuracyThresholdM: number,
): TrackDecision {
  if (
    !Number.isFinite(candidate.latitude) ||
    !Number.isFinite(candidate.longitude)
  ) {
    return { record: false, reason: 'unusable' };
  }

  if (
    candidate.accuracyM === null ||
    !Number.isFinite(candidate.accuracyM) ||
    candidate.accuracyM > accuracyThresholdM
  ) {
    return { record: false, reason: 'lowAccuracy' };
  }

  if (!last) return { record: true };

  const sinceLastMs = candidate.timestamp - Date.parse(last.recordedAt);
  if (sinceLastMs < TRACK_MIN_INTERVAL_MS) {
    return { record: false, reason: 'tooSoon' };
  }

  if (distanceM(candidate, last) < minStepM(candidate.accuracyM)) {
    return { record: false, reason: 'tooClose' };
  }

  return { record: true };
}
