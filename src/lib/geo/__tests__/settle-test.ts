import type { GpsSample } from '../average';
import { checkSettled, SETTLE_MIN_READINGS } from '../settle';

const BASE_TIME = 1_764_752_045_000;
const ORIGIN = { latitude: 39.9251, longitude: 32.866 };
const THRESHOLD_M = 10;

/** One reading per second, `northM` metres north of the origin. */
function reading(index: number, northM = 0, accuracyM = 4): GpsSample {
  return {
    latitude: ORIGIN.latitude + northM / 111_320,
    longitude: ORIGIN.longitude,
    accuracyM,
    timestamp: BASE_TIME + index * 1000,
  };
}

function still(count: number, accuracyM = 4): GpsSample[] {
  return Array.from({ length: count }, (_, index) =>
    reading(index, 0, accuracyM),
  );
}

describe('checkSettled', () => {
  it('waits for enough readings', () => {
    expect(checkSettled(still(SETTLE_MIN_READINGS - 1), THRESHOLD_M)).toEqual({
      settled: false,
      reason: 'tooFew',
    });
  });

  it('accepts a phone held still with a good fix', () => {
    expect(checkSettled(still(SETTLE_MIN_READINGS), THRESHOLD_M)).toEqual({
      settled: true,
      reason: null,
    });
  });

  it('refuses a fix worse than the threshold, however steady', () => {
    expect(checkSettled(still(10, 15), THRESHOLD_M)).toEqual({
      settled: false,
      reason: 'poorAccuracy',
    });
  });

  it('catches a fix that jumped to a new place partway through', () => {
    const samples = [
      ...[0, 1, 2, 3].map((index) => reading(index, 0)),
      ...[4, 5, 6, 7].map((index) => reading(index, 5)),
    ];
    expect(checkSettled(samples, THRESHOLD_M)).toEqual({
      settled: false,
      reason: 'drifting',
    });
  });

  it('catches a fix still creeping towards the corner', () => {
    const samples = Array.from({ length: 10 }, (_, index) =>
      reading(index, index),
    );
    expect(checkSettled(samples, THRESHOLD_M).reason).toBe('drifting');
  });

  it('accepts once the early drift has aged out of the window', () => {
    // The averaging keeps the newest ten seconds, so a corner that took
    // longer to settle is judged on where the phone ended up.
    const samples = [
      ...[0, 1, 2, 3].map((index) => reading(index, 6)),
      ...Array.from({ length: 11 }, (_, offset) => reading(offset + 5, 0)),
    ];
    expect(checkSettled(samples, THRESHOLD_M).settled).toBe(true);
  });
});
