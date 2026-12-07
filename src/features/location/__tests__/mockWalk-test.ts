import { STOP_MIN_MS } from '@/features/measure/autoCorner';
import { distanceM, MIN_DISTANCE_FROM_START_M, MIN_WALKED_M } from '@/lib/geo';

import {
  MOCK_ACCURACY_M,
  MOCK_CORNER_PAUSE_S,
  MOCK_HEIGHT_M,
  MOCK_LOOP_SECONDS,
  MOCK_SPEED_MPS,
  MOCK_WIDTH_M,
  mockDistanceAt,
  mockFix,
  mockOffsetAt,
} from '../mockWalk';

const ORIGIN = { latitude: 39.925101, longitude: 32.866012 };
const PERIMETER_M = 2 * (MOCK_WIDTH_M + MOCK_HEIGHT_M);

describe('mockOffsetAt', () => {
  it('starts at the origin corner', () => {
    expect(mockOffsetAt(0)).toEqual({ east: 0, north: 0 });
  });

  it('walks the four sides in turn', () => {
    expect(mockOffsetAt(MOCK_WIDTH_M)).toEqual({
      east: MOCK_WIDTH_M,
      north: 0,
    });
    expect(mockOffsetAt(MOCK_WIDTH_M + MOCK_HEIGHT_M)).toEqual({
      east: MOCK_WIDTH_M,
      north: MOCK_HEIGHT_M,
    });
    expect(mockOffsetAt(2 * MOCK_WIDTH_M + MOCK_HEIGHT_M)).toEqual({
      east: 0,
      north: MOCK_HEIGHT_M,
    });
  });

  it('returns to the start after a full loop', () => {
    expect(mockOffsetAt(PERIMETER_M)).toEqual({ east: 0, north: 0 });
  });

  it('loops rather than running off', () => {
    expect(mockOffsetAt(PERIMETER_M + 10)).toEqual(mockOffsetAt(10));
  });

  it('handles a negative distance without leaving the rectangle', () => {
    const offset = mockOffsetAt(-10);
    expect(offset.east).toBeGreaterThanOrEqual(0);
    expect(offset.east).toBeLessThanOrEqual(MOCK_WIDTH_M);
    expect(offset.north).toBeGreaterThanOrEqual(0);
    expect(offset.north).toBeLessThanOrEqual(MOCK_HEIGHT_M);
  });

  it('clears the closure rule minimums', () => {
    // The route must take the surveyor far enough from the start and far
    // enough in total, or the area could never be closed in a test.
    const farthest = Math.hypot(MOCK_WIDTH_M, MOCK_HEIGHT_M);
    expect(farthest).toBeGreaterThan(MIN_DISTANCE_FROM_START_M);
    expect(PERIMETER_M).toBeGreaterThan(MIN_WALKED_M);
  });
});

describe('mockDistanceAt', () => {
  const firstSideS = MOCK_WIDTH_M / MOCK_SPEED_MPS;

  it('walks the first side at walking pace', () => {
    expect(mockDistanceAt(10)).toBeCloseTo(MOCK_SPEED_MPS * 10, 6);
  });

  it('stands at a corner long enough for free mode to mark it', () => {
    expect(MOCK_CORNER_PAUSE_S * 1000).toBeGreaterThan(STOP_MIN_MS);
    expect(mockDistanceAt(firstSideS + 0.5)).toBe(MOCK_WIDTH_M);
    expect(mockDistanceAt(firstSideS + MOCK_CORNER_PAUSE_S - 0.5)).toBe(
      MOCK_WIDTH_M,
    );
  });

  it('walks on along the next side after the stop', () => {
    expect(mockDistanceAt(firstSideS + MOCK_CORNER_PAUSE_S + 10)).toBeCloseTo(
      MOCK_WIDTH_M + MOCK_SPEED_MPS * 10,
      6,
    );
  });

  it('starts the next lap after the last corner', () => {
    expect(mockDistanceAt(MOCK_LOOP_SECONDS + 10)).toBeCloseTo(
      PERIMETER_M + MOCK_SPEED_MPS * 10,
      6,
    );
  });

  it('treats a negative time as the start', () => {
    expect(mockDistanceAt(-5)).toBe(0);
  });
});

describe('mockFix', () => {
  it('reports a plausible accuracy and the given clock', () => {
    const fix = mockFix(ORIGIN, 0, 1_700_000_000_000);
    expect(fix.accuracyM).toBe(MOCK_ACCURACY_M);
    expect(fix.timestamp).toBe(1_700_000_000_000);
  });

  it('starts at the origin', () => {
    const fix = mockFix(ORIGIN, 0, 0);
    expect(distanceM(fix, ORIGIN)).toBeCloseTo(0, 6);
  });

  it('moves at walking pace', () => {
    const after10s = mockFix(ORIGIN, 10_000, 0);
    expect(distanceM(after10s, ORIGIN)).toBeCloseTo(MOCK_SPEED_MPS * 10, 1);
  });

  it('comes back to the start after one loop', () => {
    const afterLoop = mockFix(ORIGIN, MOCK_LOOP_SECONDS * 1000, 0);
    expect(distanceM(afterLoop, ORIGIN)).toBeLessThan(0.01);
  });
});
