import { offsetByMeters, type LatLng } from '@/lib/geo';

import type { LiveFix } from './useLiveLocation';

/**
 * A synthetic walk, so free mode can be exercised indoors.
 *
 * The spec puts a "fake location mode" in the developer settings for exactly
 * this: walking a real boundary to test a code change is not practical, and an
 * untested free mode is worse than a simulated one.
 *
 * The route is a rectangle walked anticlockwise at a normal pace, standing
 * still at each corner long enough for free mode to mark it. Its size clears
 * the closure rule's minimums — 10 m from the start and 20 m walked — and it
 * returns to where it began, so closing the area can be tested too.
 */

export const MOCK_WIDTH_M = 60;
export const MOCK_HEIGHT_M = 40;
export const MOCK_SPEED_MPS = 1.3;
/** Plausible open-sky accuracy. */
export const MOCK_ACCURACY_M = 4;
/** Seconds stood at each corner: past the three that mark one. */
export const MOCK_CORNER_PAUSE_S = 5;

/** Ankara, used only when there has never been a real fix to start from. */
export const MOCK_FALLBACK_ORIGIN: LatLng = {
  latitude: 39.925101,
  longitude: 32.866012,
};

const PERIMETER_M = 2 * (MOCK_WIDTH_M + MOCK_HEIGHT_M);

/** The sides in walking order, each ending at a corner. */
const SIDES_M = [MOCK_WIDTH_M, MOCK_HEIGHT_M, MOCK_WIDTH_M, MOCK_HEIGHT_M];

/** Position along the rectangle after walking `distanceM` from the corner. */
export function mockOffsetAt(distanceM: number): { east: number; north: number } {
  const along = ((distanceM % PERIMETER_M) + PERIMETER_M) % PERIMETER_M;

  if (along < MOCK_WIDTH_M) {
    return { east: along, north: 0 };
  }
  if (along < MOCK_WIDTH_M + MOCK_HEIGHT_M) {
    return { east: MOCK_WIDTH_M, north: along - MOCK_WIDTH_M };
  }
  if (along < 2 * MOCK_WIDTH_M + MOCK_HEIGHT_M) {
    return {
      east: MOCK_WIDTH_M - (along - MOCK_WIDTH_M - MOCK_HEIGHT_M),
      north: MOCK_HEIGHT_M,
    };
  }
  return {
    east: 0,
    north: MOCK_HEIGHT_M - (along - 2 * MOCK_WIDTH_M - MOCK_HEIGHT_M),
  };
}

/** Seconds for one full loop, the stops at the corners included. */
export const MOCK_LOOP_SECONDS =
  PERIMETER_M / MOCK_SPEED_MPS + SIDES_M.length * MOCK_CORNER_PAUSE_S;

/**
 * Distance along the route after `elapsedS` seconds: each side is walked,
 * then the walker stands at the corner it ends on for `MOCK_CORNER_PAUSE_S`.
 */
export function mockDistanceAt(elapsedS: number): number {
  const elapsed = Math.max(0, elapsedS);
  const laps = Math.floor(elapsed / MOCK_LOOP_SECONDS);
  let left = elapsed - laps * MOCK_LOOP_SECONDS;
  let distance = laps * PERIMETER_M;

  for (const side of SIDES_M) {
    const walkS = side / MOCK_SPEED_MPS;
    if (left < walkS) return distance + left * MOCK_SPEED_MPS;
    left -= walkS;
    distance += side;
    if (left < MOCK_CORNER_PAUSE_S) return distance;
    left -= MOCK_CORNER_PAUSE_S;
  }
  return distance;
}

export function mockFix(
  origin: LatLng,
  elapsedMs: number,
  now: number,
): LiveFix {
  const { east, north } = mockOffsetAt(mockDistanceAt(elapsedMs / 1000));
  const position = offsetByMeters(origin, east, north);

  return {
    latitude: position.latitude,
    longitude: position.longitude,
    accuracyM: MOCK_ACCURACY_M,
    altitudeM: 900,
    timestamp: now,
  };
}
