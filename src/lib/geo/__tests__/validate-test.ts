import type { LatLng } from '../coordinates';
import { canSave, validatePolygon, type ValidationCode } from '../validate';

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

const SQUARE_100M = [at(0, 0), at(100, 0), at(100, 100), at(0, 100)];

function codes(issues: { code: ValidationCode }[]): ValidationCode[] {
  return issues.map((issue) => issue.code);
}

function validate(points: readonly LatLng[], mode: 'quad' | 'free' = 'quad') {
  return validatePolygon({ points, mode, accuracyThresholdM: 10 });
}

describe('validatePolygon', () => {
  it('passes a clean 100 m square', () => {
    const result = validate(SQUARE_100M);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(canSave(result)).toBe(true);
  });

  it('rejects fewer than three points', () => {
    const result = validate([at(0, 0), at(10, 0)]);
    expect(codes(result.errors)).toEqual(['tooFewPoints']);
    expect(canSave(result)).toBe(false);
  });

  it('rejects a bow tie and reports where the edges cross', () => {
    const bowTie = [at(0, 0), at(100, 100), at(100, 0), at(0, 100)];
    const result = validate(bowTie);

    expect(codes(result.errors)).toContain('selfIntersecting');
    const issue = result.errors.find((e) => e.code === 'selfIntersecting');
    expect(issue?.intersections?.length).toBeGreaterThan(0);
  });

  it('rejects an area under 1 m²', () => {
    const tiny = [at(0, 0), at(0.4, 0), at(0.4, 0.4), at(0, 0.4)];
    const result = validate(tiny);
    expect(codes(result.errors)).toContain('areaTooSmall');
  });

  it('rejects quad corners closer than 1 m', () => {
    const pinched = [at(0, 0), at(0.3, 0), at(100, 100), at(0, 100)];
    const result = validate(pinched, 'quad');
    expect(codes(result.errors)).toContain('cornersTooClose');
  });

  it('does not apply the corner gap rule in free mode', () => {
    const pinched = [at(0, 0), at(0.3, 0), at(100, 100), at(0, 100)];
    const result = validate(pinched, 'free');
    expect(codes(result.errors)).not.toContain('cornersTooClose');
  });

  it('warns about a sliver whose points are nearly collinear', () => {
    const sliver = [at(0, 0), at(100, 0.2), at(200, 0), at(100, 0.6)];
    const result = validate(sliver);

    expect(codes(result.warnings)).toContain('veryThinShape');
    // A warning does not block saving.
    expect(canSave(result)).toBe(true);
  });

  it('warns about points worse than the accuracy threshold', () => {
    const result = validatePolygon({
      points: SQUARE_100M,
      mode: 'quad',
      accuracies: [3, 4, 18, 25],
      accuracyThresholdM: 10,
    });

    const issue = result.warnings.find((e) => e.code === 'lowAccuracyPoints');
    expect(issue?.count).toBe(2);
  });

  it('does not warn when every point is within the threshold', () => {
    const result = validatePolygon({
      points: SQUARE_100M,
      mode: 'quad',
      accuracies: [3, 4, 5, 2],
      accuracyThresholdM: 10,
    });
    expect(codes(result.warnings)).not.toContain('lowAccuracyPoints');
  });

  it('ignores points whose accuracy is unknown', () => {
    const result = validatePolygon({
      points: SQUARE_100M,
      mode: 'quad',
      accuracies: [null, null, null, null],
      accuracyThresholdM: 10,
    });
    expect(codes(result.warnings)).not.toContain('lowAccuracyPoints');
  });

  it('warns about an area over 1 km²', () => {
    const huge = [at(0, 0), at(2000, 0), at(2000, 2000), at(0, 2000)];
    const result = validate(huge);

    expect(codes(result.warnings)).toContain('areaVeryLarge');
    expect(canSave(result)).toBe(true);
  });

  it('reports every problem at once instead of stopping at the first', () => {
    const bad = [at(0, 0), at(0.3, 0), at(0.3, 0.3), at(0, 0.3)];
    const result = validate(bad);

    expect(codes(result.errors)).toContain('areaTooSmall');
    expect(codes(result.errors)).toContain('cornersTooClose');
  });
});
