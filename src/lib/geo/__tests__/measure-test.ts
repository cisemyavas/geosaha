import {
  distanceM,
  toClosedRing,
  type LatLng,
} from '../coordinates';
import {
  allPoints,
  edgeLengthsM,
  medianAccuracyM,
  polygonAreaM2,
} from '../measure';

/** Reference point in Ankara, where the spec's example areas sit. */
const ORIGIN: LatLng = { latitude: 39.9251, longitude: 32.866 };

const METRES_PER_DEG_LAT = 111_320;

/** Builds a square of the requested side length, in metres. */
function square(sideM: number, origin: LatLng = ORIGIN): LatLng[] {
  const dLat = sideM / METRES_PER_DEG_LAT;
  const dLng =
    sideM / (METRES_PER_DEG_LAT * Math.cos((origin.latitude * Math.PI) / 180));

  return [
    { latitude: origin.latitude, longitude: origin.longitude },
    { latitude: origin.latitude, longitude: origin.longitude + dLng },
    { latitude: origin.latitude + dLat, longitude: origin.longitude + dLng },
    { latitude: origin.latitude + dLat, longitude: origin.longitude },
  ];
}

describe('polygonAreaM2', () => {
  // The spec's acceptance check for this phase.
  it('measures a 100 x 100 m square as 10 000 m² within 0.5%', () => {
    const measured = polygonAreaM2(square(100));
    expect(measured).toBeGreaterThan(10_000 * 0.995);
    expect(measured).toBeLessThan(10_000 * 1.005);
  });

  it('measures a 50 x 50 m square as 2 500 m² within 0.5%', () => {
    const measured = polygonAreaM2(square(50));
    expect(measured).toBeGreaterThan(2_500 * 0.995);
    expect(measured).toBeLessThan(2_500 * 1.005);
  });

  it('scales with the square of the side length', () => {
    const small = polygonAreaM2(square(100));
    const large = polygonAreaM2(square(200));
    expect(large / small).toBeCloseTo(4, 1);
  });

  it('returns 0 for fewer than three points', () => {
    expect(polygonAreaM2([])).toBe(0);
    expect(polygonAreaM2([ORIGIN])).toBe(0);
    expect(polygonAreaM2([ORIGIN, { ...ORIGIN, latitude: 39.93 }])).toBe(0);
  });

  it('gives the same area whichever way the ring is wound', () => {
    const ring = square(100);
    expect(polygonAreaM2(ring)).toBeCloseTo(
      polygonAreaM2([...ring].reverse()),
      6,
    );
  });
});

describe('edgeLengthsM', () => {
  it('returns one closing edge per point', () => {
    const edges = edgeLengthsM(square(100));
    expect(edges).toHaveLength(4);
    for (const edge of edges) {
      expect(edge).toBeGreaterThan(100 * 0.995);
      expect(edge).toBeLessThan(100 * 1.005);
    }
  });

  it('returns an empty list for a single point', () => {
    expect(edgeLengthsM([ORIGIN])).toEqual([]);
  });
});

describe('distanceM', () => {
  it('is zero between a point and itself', () => {
    expect(distanceM(ORIGIN, ORIGIN)).toBe(0);
  });

  it('is symmetric', () => {
    const other = { latitude: 39.93, longitude: 32.87 };
    expect(distanceM(ORIGIN, other)).toBeCloseTo(distanceM(other, ORIGIN), 9);
  });

  it('matches a known one-degree-of-latitude span', () => {
    const north = { latitude: ORIGIN.latitude + 1, longitude: ORIGIN.longitude };
    expect(distanceM(ORIGIN, north)).toBeGreaterThan(111_000);
    expect(distanceM(ORIGIN, north)).toBeLessThan(111_400);
  });
});

describe('allPoints', () => {
  it('lists the points part after part', () => {
    expect(
      allPoints({ parts: [{ points: [1, 2] }, { points: [] }, { points: [3] }] }),
    ).toEqual([1, 2, 3]);
  });

  it('is empty without parts', () => {
    expect(allPoints({ parts: [] })).toEqual([]);
  });
});

describe('medianAccuracyM', () => {
  it('takes the median, so one bad fix does not move it', () => {
    const readings = [2, 3, 4, 40].map((accuracyM) => ({ accuracyM }));
    expect(medianAccuracyM(readings)).toBe(3.5);
  });

  it('skips readings without an accuracy', () => {
    expect(
      medianAccuracyM([{ accuracyM: null }, { accuracyM: 5 }, { accuracyM: null }]),
    ).toBe(5);
  });

  it('is null when no reading has one', () => {
    expect(medianAccuracyM([])).toBeNull();
    expect(medianAccuracyM([{ accuracyM: null }])).toBeNull();
  });
});

describe('toClosedRing', () => {
  it('repeats the first position at the end', () => {
    const ring = toClosedRing(square(100));
    expect(ring).toHaveLength(5);
    expect(ring[0]).toEqual(ring[4]);
  });

  it('writes positions as [longitude, latitude]', () => {
    const ring = toClosedRing(square(100));
    expect(ring[0]).toEqual([
      Number(ORIGIN.longitude.toFixed(7)),
      Number(ORIGIN.latitude.toFixed(7)),
    ]);
  });

  it('does not add a duplicate when the ring is already closed', () => {
    const points = square(100);
    const first = points[0];
    if (!first) throw new Error('fixture is empty');
    const ring = toClosedRing([...points, first]);
    expect(ring).toHaveLength(5);
  });

  it('returns an empty ring for fewer than three points', () => {
    expect(toClosedRing([ORIGIN])).toEqual([]);
  });
});
