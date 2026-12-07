import {
  averageSamples,
  distanceM,
  type GpsSample,
  type LatLng,
} from '@/lib/geo';
import type { Point } from '@/types/domain';

/**
 * Free mode has no pin button: a surveyor who stands still at a corner for
 * this long gets it marked from the readings taken there. The card tells them
 * the number of seconds.
 */
export const STOP_MIN_MS = 3000;

/** Readings within this of the first one count as standing still, in metres. */
export const STOP_RADIUS_M = 2;

/**
 * Once a corner is marked, the stop lasts until a reading lands this far
 * from where it began. Wider than `STOP_RADIUS_M`, so the jitter of a phone
 * held still does not end it.
 */
export const STOP_LEAVE_M = 4;

/** Fewer readings than this say nothing about standing still. */
export const STOP_MIN_READINGS = 3;

/** Readings averaged into one corner at most; standing longer adds nothing. */
export const STOP_MAX_READINGS = 15;

/**
 * Readings taken while the surveyor may be standing still. The first is
 * where the possible stop began.
 */
export type StopTracker = {
  samples: GpsSample[];
  /** True once the stop has lasted `STOP_MIN_MS` and made a corner. */
  stopped: boolean;
};

/**
 * `stopped`: standing long enough, mark a corner now. `refined`: still
 * standing, the corner can be averaged over more readings. `left`: walking
 * again.
 */
export type StopEvent = 'stopped' | 'refined' | 'left';

export type StopStep = { tracker: StopTracker; event: StopEvent | null };

/**
 * Feeds one reading to the stop tracker. Raw readings are used rather than
 * the smoothed trail, whose lag would hold a surveyor who just stopped for
 * a second or two longer than the card promises.
 */
export function trackStop(
  tracker: StopTracker | null,
  sample: GpsSample,
): StopStep {
  const anchor = tracker?.samples[0];

  if (tracker && anchor) {
    const radius = tracker.stopped ? STOP_LEAVE_M : STOP_RADIUS_M;
    if (distanceM(sample, anchor) <= radius) {
      const full = tracker.samples.length >= STOP_MAX_READINGS;
      const samples = full ? tracker.samples : [...tracker.samples, sample];

      if (
        !tracker.stopped &&
        samples.length >= STOP_MIN_READINGS &&
        sample.timestamp - anchor.timestamp >= STOP_MIN_MS
      ) {
        return { tracker: { samples, stopped: true }, event: 'stopped' };
      }

      return {
        tracker: { samples, stopped: tracker.stopped },
        event: tracker.stopped && !full ? 'refined' : null,
      };
    }
  }

  // Walking, or the first reading: a possible stop begins here.
  return {
    tracker: { samples: [sample], stopped: false },
    event: tracker?.stopped ? 'left' : null,
  };
}

/**
 * The corner a stop marks: the readings taken there, averaged as a quad
 * corner is. `averageSamples` keeps the newest ten seconds, which drops the
 * reading the surveyor was still walking in once they have stood long enough.
 */
export function cornerFromStop(
  samples: readonly GpsSample[],
  id: string,
  accuracyThresholdM: number,
): Point | null {
  const first = samples[0];
  const averaged = averageSamples(samples, { accuracyThresholdM });
  if (!first || !averaged) return null;

  return {
    id,
    role: 'corner',
    latitude: averaged.latitude,
    longitude: averaged.longitude,
    originalLatitude: null,
    originalLongitude: null,
    altitudeM: averaged.altitudeM,
    accuracyM: averaged.accuracyM,
    spreadM: averaged.spreadM,
    sampleCount: averaged.sampleCount,
    edited: false,
    // Where it sits in the walk: the trail is merged with corners by time.
    capturedAt: new Date(first.timestamp).toISOString(),
  };
}

/**
 * A stop marks a new corner unless it is at the start, which the start point
 * already marks, or at the corner just made, where the surveyor only shuffled
 * a step. "At" is the stop's own allowance for a phone held still. Kept that
 * small so a small parcel still gets the corners near its start.
 *
 * `arrivalRadiusM` is the closure radius once the area can be closed, and
 * null before. A stop that close to the start is then the surveyor back at
 * the flag, waiting to press Alanı Kapat: after minutes of walking the GPS
 * can put them a few metres from the start point, and a corner made there
 * would land beside the first side and cross it.
 */
export function isNewCorner(
  corner: LatLng,
  start: LatLng | null,
  lastCorner: LatLng | null,
  arrivalRadiusM: number | null = null,
): boolean {
  if (start && arrivalRadiusM !== null && distanceM(corner, start) <= arrivalRadiusM) {
    return false;
  }
  for (const marked of [start, lastCorner]) {
    if (marked && distanceM(corner, marked) < STOP_LEAVE_M) return false;
  }
  return true;
}
