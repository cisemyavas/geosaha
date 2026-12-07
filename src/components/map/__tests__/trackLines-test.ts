import { offsetByMeters } from '@/lib/geo';
import { ANKARA } from '@/test-support/fixtures';
import type { TrackPoint } from '@/types/domain';

import { TRACK_GAP_M, trackLines } from '../trackLines';

const BASE_MS = Date.parse('2026-12-04T09:00:00.000Z');

/** A trail point `east` metres from the origin, `second` seconds in. */
function reading(east: number, second: number, segment = 0): TrackPoint {
  return {
    ...offsetByMeters(ANKARA, east, 0),
    accuracyM: 4,
    recordedAt: new Date(BASE_MS + second * 1000).toISOString(),
    segment,
  };
}

/** Each line as [number of positions, gap]. */
function shape(track: readonly TrackPoint[]) {
  return trackLines(track).map((line) => [line.coordinates.length, line.gap]);
}

describe('trackLines', () => {
  it('draws an unbroken walk as one solid line', () => {
    const walk = [0, 2, 4, 6].map((east, second) => reading(east, second));
    expect(shape(walk)).toEqual([[4, false]]);
  });

  it('dashes the stretch across a pause or a trip out of the app', () => {
    const walk = [
      reading(0, 0),
      reading(2, 1),
      // Resumed 30 m on: a new segment.
      reading(32, 60, 1),
      reading(34, 61, 1),
    ];

    expect(shape(walk)).toEqual([
      [2, false],
      [2, true],
      [2, false],
    ]);
  });

  it('dashes a stretch where weak readings were skipped', () => {
    const walk = [
      reading(0, 0),
      reading(2, 1),
      reading(2 + TRACK_GAP_M + 1, 9),
      reading(13, 10),
    ];

    const lines = trackLines(walk);
    expect(lines.map((line) => line.gap)).toEqual([false, true, false]);
    // The gap runs exactly between the readings on either side of it.
    expect(lines[1]?.coordinates).toEqual([
      { latitude: walk[1]?.latitude, longitude: walk[1]?.longitude },
      { latitude: walk[2]?.latitude, longitude: walk[2]?.longitude },
    ]);
  });

  it('keeps a lone reading between two gaps in the dashed lines', () => {
    const walk = [reading(0, 0), reading(20, 30, 1), reading(40, 60, 2)];
    expect(shape(walk)).toEqual([
      [2, true],
      [2, true],
    ]);
  });

  it('keeps the key of a line while the walk grows', () => {
    const walk = [0, 2, 4].map((east, second) => reading(east, second));
    const before = trackLines(walk).map((line) => line.key);
    const after = trackLines([...walk, reading(6, 3)]).map((line) => line.key);
    expect(after).toEqual(before);
  });

  it('draws nothing for no walk or a single reading', () => {
    expect(trackLines([])).toEqual([]);
    expect(trackLines([reading(0, 0)])).toEqual([]);
  });
});
