import { averageSamples, type GpsSample } from '../average';
import { distanceM } from '../coordinates';

const BASE_TIME = 1_764_752_045_000;
const ORIGIN = { latitude: 39.9251, longitude: 32.866 };

function sample(
  overrides: Partial<GpsSample> & { accuracyM: number | null },
): GpsSample {
  return {
    latitude: ORIGIN.latitude,
    longitude: ORIGIN.longitude,
    timestamp: BASE_TIME,
    ...overrides,
  };
}

/** Offsets a sample by roughly the given metres of latitude. */
function offsetByMeters(metres: number): number {
  return ORIGIN.latitude + metres / 111_320;
}

describe('averageSamples', () => {
  const options = { accuracyThresholdM: 10 };

  it('returns null when given no samples', () => {
    expect(averageSamples([], options)).toBeNull();
  });

  it('returns the single sample it is given', () => {
    const result = averageSamples([sample({ accuracyM: 4 })], options);
    expect(result?.latitude).toBeCloseTo(ORIGIN.latitude, 9);
    expect(result?.sampleCount).toBe(1);
  });

  it('weights an accurate reading far above an imprecise one', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 2, latitude: ORIGIN.latitude }),
        sample({ accuracyM: 10, latitude: offsetByMeters(10) }),
      ],
      options,
    );

    // 1/2² against 1/10² is 25:1, so the result sits close to the precise fix.
    const driftM = distanceM(
      { latitude: result?.latitude ?? 0, longitude: result?.longitude ?? 0 },
      ORIGIN,
    );
    expect(driftM).toBeLessThan(1);
  });

  it('reports the median accuracy rather than a flattered value', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 3 }),
        sample({ accuracyM: 5 }),
        sample({ accuracyM: 9 }),
      ],
      options,
    );
    expect(result?.accuracyM).toBe(5);
  });

  it('drops readings worse than the threshold', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 3 }),
        sample({ accuracyM: 4 }),
        sample({ accuracyM: 40, latitude: offsetByMeters(50) }),
      ],
      options,
    );
    expect(result?.sampleCount).toBe(2);
  });

  it('keeps imprecise readings when every reading is imprecise', () => {
    const result = averageSamples(
      [sample({ accuracyM: 30 }), sample({ accuracyM: 35 })],
      options,
    );
    // A point must still be capturable; the poor accuracy is reported instead.
    expect(result?.sampleCount).toBe(2);
    expect(result?.accuracyM).toBeGreaterThan(options.accuracyThresholdM);
  });

  it('drops readings older than the age limit', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 3, timestamp: BASE_TIME }),
        sample({ accuracyM: 3, timestamp: BASE_TIME - 60_000 }),
      ],
      { ...options, maxAgeMs: 10_000 },
    );
    expect(result?.sampleCount).toBe(1);
  });

  it('rejects a lone GPS jump away from the cluster', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 3, latitude: offsetByMeters(0) }),
        sample({ accuracyM: 3, latitude: offsetByMeters(1) }),
        sample({ accuracyM: 3, latitude: offsetByMeters(2) }),
        sample({ accuracyM: 3, latitude: offsetByMeters(1.5) }),
        sample({ accuracyM: 3, latitude: offsetByMeters(80) }),
      ],
      options,
    );

    expect(result?.sampleCount).toBe(4);
    const driftM = distanceM(
      { latitude: result?.latitude ?? 0, longitude: result?.longitude ?? 0 },
      { latitude: offsetByMeters(1.125), longitude: ORIGIN.longitude },
    );
    expect(driftM).toBeLessThan(1);
  });

  it('keeps every reading when the cluster is tight', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 3, latitude: offsetByMeters(0) }),
        sample({ accuracyM: 3, latitude: offsetByMeters(0.1) }),
        sample({ accuracyM: 3, latitude: offsetByMeters(0.2) }),
      ],
      options,
    );
    expect(result?.sampleCount).toBe(3);
  });

  it('reports spread as the distance to the farthest kept reading', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 3, latitude: offsetByMeters(0) }),
        sample({ accuracyM: 3, latitude: offsetByMeters(4) }),
      ],
      options,
    );
    expect(result?.spreadM).toBeGreaterThan(1.5);
    expect(result?.spreadM).toBeLessThan(2.5);
  });

  it('treats a missing accuracy as the worst case', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 2, latitude: ORIGIN.latitude }),
        sample({ accuracyM: null, latitude: offsetByMeters(20) }),
      ],
      options,
    );
    // The reading without accuracy is dropped by the threshold filter.
    expect(result?.sampleCount).toBe(1);
  });

  it('averages altitude when readings carry it', () => {
    const result = averageSamples(
      [
        sample({ accuracyM: 3, altitudeM: 900 }),
        sample({ accuracyM: 3, altitudeM: 902 }),
        sample({ accuracyM: 3, altitudeM: 904 }),
      ],
      options,
    );
    expect(result?.altitudeM).toBe(902);
  });

  it('leaves altitude null when no reading carries it', () => {
    const result = averageSamples([sample({ accuracyM: 3 })], options);
    expect(result?.altitudeM).toBeNull();
  });
});
