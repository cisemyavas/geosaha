import {
  PARCEL_LATITUDE_DELTA,
  regionAround,
  regionForPoints,
} from '../mapRegion';

/** Ankara, roughly. */
const ANKARA = { latitude: 39.925101, longitude: 32.866012 };

describe('regionAround', () => {
  it('centres on the coordinate', () => {
    const region = regionAround(ANKARA);
    expect(region.latitude).toBe(ANKARA.latitude);
    expect(region.longitude).toBe(ANKARA.longitude);
  });

  it('uses the parcel delta by default', () => {
    expect(regionAround(ANKARA).latitudeDelta).toBe(PARCEL_LATITUDE_DELTA);
  });

  it('widens the longitude span away from the equator', () => {
    const region = regionAround(ANKARA);
    // cos(39.93°) ≈ 0.767, so longitude needs about 1.3× the latitude span.
    expect(region.longitudeDelta).toBeGreaterThan(region.latitudeDelta);
    expect(region.longitudeDelta / region.latitudeDelta).toBeCloseTo(1.303, 2);
  });

  it('keeps a square view at the equator', () => {
    const region = regionAround({ latitude: 0, longitude: 30 });
    expect(region.longitudeDelta).toBeCloseTo(region.latitudeDelta, 10);
  });
});

describe('regionForPoints', () => {
  it('returns null for an empty list', () => {
    expect(regionForPoints([])).toBeNull();
  });

  it('centres on the bounding box of the points', () => {
    const region = regionForPoints([
      { latitude: 39.9, longitude: 32.8 },
      { latitude: 40.0, longitude: 32.9 },
    ]);

    expect(region).not.toBeNull();
    expect(region?.latitude).toBeCloseTo(39.95, 10);
    expect(region?.longitude).toBeCloseTo(32.85, 10);
  });

  it('adds margin around the points', () => {
    const region = regionForPoints([
      { latitude: 39.9, longitude: 32.8 },
      { latitude: 40.0, longitude: 32.8 },
    ]);

    // The span is 0.1°, so the region must be wider than that.
    expect(region?.latitudeDelta).toBeGreaterThan(0.1);
  });

  it('never collapses onto a single point', () => {
    const region = regionForPoints([ANKARA]);
    expect(region?.latitudeDelta).toBeGreaterThan(0);
    expect(region?.longitudeDelta).toBeGreaterThan(0);
  });

  it('ignores the order the points arrive in', () => {
    const forward = regionForPoints([
      { latitude: 39.9, longitude: 32.9 },
      { latitude: 40.0, longitude: 32.8 },
    ]);
    const reversed = regionForPoints([
      { latitude: 40.0, longitude: 32.8 },
      { latitude: 39.9, longitude: 32.9 },
    ]);

    expect(forward).toEqual(reversed);
  });
});
