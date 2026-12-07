import type { LatLng } from '../coordinates';
import { polygonAreaM2 } from '../measure';
import { orderCornersByAngle } from '../quad';

const ORIGIN: LatLng = { latitude: 39.9251, longitude: 32.866 };
const METRES_PER_DEG_LAT = 111_320;

function at(eastM: number, northM: number): LatLng {
  const dLng =
    eastM / (METRES_PER_DEG_LAT * Math.cos((ORIGIN.latitude * Math.PI) / 180));
  return {
    latitude: ORIGIN.latitude + northM / METRES_PER_DEG_LAT,
    longitude: ORIGIN.longitude + dLng,
  };
}

/** Corners of a 100 m square, already in ring order. */
const SQUARE_IN_ORDER = [at(0, 0), at(100, 0), at(100, 100), at(0, 100)];

/** The same corners marked diagonally, which would form a bow tie. */
const SQUARE_CROSSED = [at(0, 0), at(100, 100), at(100, 0), at(0, 100)];

describe('orderCornersByAngle', () => {
  it('leaves corners already in ring order untouched', () => {
    const result = orderCornersByAngle(SQUARE_IN_ORDER);
    expect(result.reordered).toBe(false);
    expect(result.points).toEqual(SQUARE_IN_ORDER);
  });

  it('fixes a crossed order and reports that it did', () => {
    const result = orderCornersByAngle(SQUARE_CROSSED);
    expect(result.reordered).toBe(true);
  });

  it('turns a bow tie into a full-area square', () => {
    // The crossed order measures about half the true area.
    const crossedArea = polygonAreaM2(SQUARE_CROSSED);
    const fixedArea = polygonAreaM2(orderCornersByAngle(SQUARE_CROSSED).points);

    expect(crossedArea).toBeLessThan(9_000);
    expect(fixedArea).toBeGreaterThan(10_000 * 0.995);
    expect(fixedArea).toBeLessThan(10_000 * 1.005);
  });

  it('keeps the first corner first, so the start stays put', () => {
    const result = orderCornersByAngle(SQUARE_CROSSED);
    expect(result.points[0]).toEqual(SQUARE_CROSSED[0]);
  });

  it('returns the same set of corners it was given', () => {
    const result = orderCornersByAngle(SQUARE_CROSSED);
    expect(result.points).toHaveLength(SQUARE_CROSSED.length);
    for (const corner of SQUARE_CROSSED) {
      expect(result.points).toContain(corner);
    }
  });

  it('passes through fewer than three corners unchanged', () => {
    const two = [at(0, 0), at(10, 10)];
    const result = orderCornersByAngle(two);
    expect(result.reordered).toBe(false);
    expect(result.points).toEqual(two);
  });

  it('orders five corners into a simple ring', () => {
    const scrambled = [at(0, 0), at(100, 100), at(50, 140), at(100, 0), at(0, 100)];
    const ordered = orderCornersByAngle(scrambled);
    expect(ordered.reordered).toBe(true);
    // A simple ring over these corners encloses more than any crossed order.
    expect(polygonAreaM2(ordered.points)).toBeGreaterThan(
      polygonAreaM2(scrambled),
    );
  });
});
