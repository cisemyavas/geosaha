import type { TrackPoint } from '@/types/domain';

import {
  evaluateTrackPoint,
  minStepM,
  TRACK_MIN_INTERVAL_MS,
  TRACK_MIN_STEP_M,
} from '../trackRecorder';

const THRESHOLD = 10;
const BASE_MS = Date.parse('2026-12-03T09:00:00.000Z');

function last(
  latitude: number,
  longitude: number,
  atMs: number = BASE_MS,
): TrackPoint {
  return {
    latitude,
    longitude,
    accuracyM: 4,
    recordedAt: new Date(atMs).toISOString(),
    segment: 0,
  };
}

describe('minStepM', () => {
  it('is two metres when accuracy is unknown', () => {
    expect(TRACK_MIN_STEP_M).toBe(2);
    expect(minStepM(null)).toBe(2);
    expect(minStepM(Number.NaN)).toBe(2);
  });

  it('is two metres for a good fix', () => {
    expect(minStepM(1)).toBe(2);
    expect(minStepM(4)).toBe(2);
  });

  it('is half the accuracy once that exceeds two metres', () => {
    expect(minStepM(8)).toBe(4);
    expect(minStepM(20)).toBe(10);
  });
});

describe('evaluateTrackPoint', () => {
  it('records the first point of a walk', () => {
    const decision = evaluateTrackPoint(
      { latitude: 39.925, longitude: 32.866, accuracyM: 4, timestamp: BASE_MS },
      null,
      THRESHOLD,
    );
    expect(decision).toEqual({ record: true });
  });

  it('rejects a reading with no accuracy', () => {
    const decision = evaluateTrackPoint(
      {
        latitude: 39.925,
        longitude: 32.866,
        accuracyM: null,
        timestamp: BASE_MS,
      },
      null,
      THRESHOLD,
    );
    expect(decision).toEqual({ record: false, reason: 'lowAccuracy' });
  });

  it('rejects a reading worse than the threshold', () => {
    const decision = evaluateTrackPoint(
      {
        latitude: 39.925,
        longitude: 32.866,
        accuracyM: THRESHOLD + 0.1,
        timestamp: BASE_MS,
      },
      null,
      THRESHOLD,
    );
    expect(decision).toEqual({ record: false, reason: 'lowAccuracy' });
  });

  it('accepts a reading exactly at the threshold', () => {
    const decision = evaluateTrackPoint(
      {
        latitude: 39.925,
        longitude: 32.866,
        accuracyM: THRESHOLD,
        timestamp: BASE_MS,
      },
      null,
      THRESHOLD,
    );
    expect(decision).toEqual({ record: true });
  });

  it('rejects a reading less than a second after the last', () => {
    const decision = evaluateTrackPoint(
      {
        latitude: 39.926,
        longitude: 32.867,
        accuracyM: 4,
        timestamp: BASE_MS + TRACK_MIN_INTERVAL_MS - 1,
      },
      last(39.925, 32.866),
      THRESHOLD,
    );
    expect(decision).toEqual({ record: false, reason: 'tooSoon' });
  });

  it('rejects a reading that has not moved two metres', () => {
    // About 1.7 m north, with a 4 m fix needing a 2 m step.
    const decision = evaluateTrackPoint(
      {
        latitude: 39.925015,
        longitude: 32.866,
        accuracyM: 4,
        timestamp: BASE_MS + 2000,
      },
      last(39.925, 32.866),
      THRESHOLD,
    );
    expect(decision).toEqual({ record: false, reason: 'tooClose' });
  });

  it('records a reading that cleared both the interval and the step', () => {
    // About 11 m north.
    const decision = evaluateTrackPoint(
      {
        latitude: 39.9251,
        longitude: 32.866,
        accuracyM: 4,
        timestamp: BASE_MS + 2000,
      },
      last(39.925, 32.866),
      THRESHOLD,
    );
    expect(decision).toEqual({ record: true });
  });

  it('demands a bigger step from a poorer fix', () => {
    // About 5.5 m north: enough for a 4 m fix, not for a 16 m one.
    const candidate = {
      latitude: 39.92505,
      longitude: 32.866,
      timestamp: BASE_MS + 2000,
    };

    expect(
      evaluateTrackPoint({ ...candidate, accuracyM: 4 }, last(39.925, 32.866), 20),
    ).toEqual({ record: true });

    expect(
      evaluateTrackPoint({ ...candidate, accuracyM: 16 }, last(39.925, 32.866), 20),
    ).toEqual({ record: false, reason: 'tooClose' });
  });

  it('rejects an unusable coordinate', () => {
    const decision = evaluateTrackPoint(
      {
        latitude: Number.NaN,
        longitude: 32.866,
        accuracyM: 4,
        timestamp: BASE_MS,
      },
      null,
      THRESHOLD,
    );
    expect(decision).toEqual({ record: false, reason: 'unusable' });
  });
});
