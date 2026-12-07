import type { GpsSample } from '../average';
import { distanceM } from '../coordinates';
import { isJump, smoothFix, type SmoothState } from '../smooth';

const BASE_TIME = 1_764_752_045_000;
const ORIGIN = { latitude: 39.9251, longitude: 32.866 };

function northOf(metres: number): number {
  return ORIGIN.latitude + metres / 111_320;
}

function reading(
  northM: number,
  seconds: number,
  accuracyM: number | null = 5,
): GpsSample {
  return {
    latitude: northOf(northM),
    longitude: ORIGIN.longitude,
    accuracyM,
    timestamp: BASE_TIME + seconds * 1000,
  };
}

/** An estimate at the origin, ±5 m, at time zero. */
const HERE: SmoothState = {
  ...ORIGIN,
  varianceM2: 25,
  timestamp: BASE_TIME,
};

describe('isJump', () => {
  it('has nothing to compare the first reading with', () => {
    expect(isJump(reading(500, 1), null)).toBe(false);
  });

  it('lets a walking step through', () => {
    expect(isJump(reading(2, 1), HERE)).toBe(false);
  });

  it('rejects a hundred metres in one second', () => {
    expect(isJump(reading(100, 1), HERE)).toBe(true);
  });

  it('accepts the same place once enough time has passed', () => {
    // A real move after a bad reference is taken back within a minute.
    expect(isJump(reading(100, 60), HERE)).toBe(false);
  });

  it('gives a reading without accuracy the benefit of the doubt', () => {
    expect(isJump(reading(40, 1, null), HERE)).toBe(false);
  });
});

describe('smoothFix', () => {
  it('starts from the first reading as it is', () => {
    const state = smoothFix(null, reading(3, 0, 4));
    expect(state.latitude).toBeCloseTo(northOf(3), 9);
    expect(state.varianceM2).toBe(16);
    expect(state.timestamp).toBe(BASE_TIME);
  });

  it('splits the difference between two equal readings at the same time', () => {
    const state = smoothFix(HERE, reading(10, 0, 5));
    expect(distanceM(state, ORIGIN)).toBeCloseTo(5, 1);
    expect(state.varianceM2).toBeCloseTo(12.5, 6);
  });

  it('barely moves a good estimate for a poor reading', () => {
    const good: SmoothState = { ...HERE, varianceM2: 9 };
    const state = smoothFix(good, reading(10, 1, 15));
    expect(distanceM(state, ORIGIN)).toBeLessThan(1);
  });

  it('follows a good reading most of the way', () => {
    const poor: SmoothState = { ...HERE, varianceM2: 225 };
    const state = smoothFix(poor, reading(10, 1, 3));
    expect(distanceM(state, ORIGIN)).toBeGreaterThan(9);
  });

  it('trails a walker by about a metre at ±3 m', () => {
    const speedMps = 1.4;
    let state: SmoothState | null = null;
    for (let second = 0; second <= 30; second += 1) {
      state = smoothFix(state, reading(second * speedMps, second, 3));
    }
    const lagM = distanceM(state ?? HERE, {
      latitude: northOf(30 * speedMps),
      longitude: ORIGIN.longitude,
    });
    expect(lagM).toBeGreaterThan(0.5);
    expect(lagM).toBeLessThan(1.5);
  });

  it('does not move its clock back for a late reading', () => {
    const later: SmoothState = { ...HERE, timestamp: BASE_TIME + 5000 };
    expect(smoothFix(later, reading(1, 2)).timestamp).toBe(BASE_TIME + 5000);
  });
});
