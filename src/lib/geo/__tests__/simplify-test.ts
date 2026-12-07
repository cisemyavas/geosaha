import type { LatLng } from '../coordinates';
import { simplifyPathMeters } from '../simplify';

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

describe('simplifyPathMeters', () => {
  it('collapses a straight run of readings to its endpoints', () => {
    const path = [at(0, 0), at(25, 0), at(50, 0), at(75, 0), at(100, 0)];
    expect(simplifyPathMeters(path, 1)).toHaveLength(2);
  });

  it('keeps a corner that departs further than the tolerance', () => {
    const path = [at(0, 0), at(50, 6), at(100, 0)];
    expect(simplifyPathMeters(path, 1)).toHaveLength(3);
  });

  it('drops a wobble smaller than the tolerance', () => {
    const path = [at(0, 0), at(50, 0.4), at(100, 0)];
    expect(simplifyPathMeters(path, 1)).toHaveLength(2);
  });

  it('respects the tolerance setting', () => {
    const path = [at(0, 0), at(50, 1.5), at(100, 0)];
    // Tolerance is in metres, so the same wobble survives a tighter setting.
    expect(simplifyPathMeters(path, 0.5)).toHaveLength(3);
    expect(simplifyPathMeters(path, 2)).toHaveLength(2);
  });

  it('never removes a locked point, however straight the run', () => {
    const path = [at(0, 0), at(25, 0), at(50, 0), at(75, 0), at(100, 0)];
    const result = simplifyPathMeters(path, 1, [2]);

    expect(result).toHaveLength(3);
    expect(result[1]).toEqual(path[2]);
  });

  it('keeps every pin the surveyor dropped', () => {
    const path = [
      at(0, 0),
      at(20, 0),
      at(40, 0),
      at(60, 0),
      at(80, 0),
      at(100, 0),
    ];
    const result = simplifyPathMeters(path, 1, [1, 3, 4]);

    expect(result).toHaveLength(5);
    expect(result).toContain(path[1]);
    expect(result).toContain(path[3]);
    expect(result).toContain(path[4]);
  });

  it('always keeps the first and last reading', () => {
    const path = [at(0, 0), at(25, 0), at(50, 0), at(100, 0)];
    const result = simplifyPathMeters(path, 5);

    expect(result[0]).toEqual(path[0]);
    expect(result[result.length - 1]).toEqual(path[path.length - 1]);
  });

  it('returns points in their original order', () => {
    const path = [at(0, 0), at(30, 8), at(60, 2), at(90, 9), at(120, 0)];
    const result = simplifyPathMeters(path, 1);
    const indices = result.map((point) => path.indexOf(point));

    expect(indices).toEqual([...indices].sort((a, b) => a - b));
  });

  it('ignores out-of-range locked indices', () => {
    const path = [at(0, 0), at(50, 0), at(100, 0)];
    expect(simplifyPathMeters(path, 1, [-5, 99])).toHaveLength(2);
  });

  it('passes a two-point path straight through', () => {
    const path = [at(0, 0), at(100, 0)];
    expect(simplifyPathMeters(path, 1)).toEqual(path);
  });

  it('passes everything through when the tolerance is zero', () => {
    const path = [at(0, 0), at(25, 0), at(50, 0), at(100, 0)];
    expect(simplifyPathMeters(path, 0)).toEqual(path);
  });

  it('thins a dense walk substantially while keeping its shape', () => {
    // A 100 m straight line sampled every metre, as a steady walk would be.
    const path = Array.from({ length: 101 }, (_, index) => at(index, 0));
    const result = simplifyPathMeters(path, 1);

    expect(result.length).toBeLessThan(10);
    expect(result[0]).toEqual(path[0]);
    expect(result[result.length - 1]).toEqual(path[100]);
  });
});
