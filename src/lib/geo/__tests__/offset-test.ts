import { distanceM, offsetByMeters, toLocalMeters } from '../coordinates';

const ANKARA = { latitude: 39.925101, longitude: 32.866012 };
const EQUATOR = { latitude: 0, longitude: 30 };

describe('offsetByMeters', () => {
  it('returns the origin for a zero offset', () => {
    expect(offsetByMeters(ANKARA, 0, 0)).toEqual(ANKARA);
  });

  it('moves the requested distance north', () => {
    const moved = offsetByMeters(ANKARA, 0, 100);
    expect(distanceM(ANKARA, moved)).toBeCloseTo(100, 2);
    expect(moved.latitude).toBeGreaterThan(ANKARA.latitude);
    expect(moved.longitude).toBe(ANKARA.longitude);
  });

  it('moves the requested distance east', () => {
    const moved = offsetByMeters(ANKARA, 100, 0);
    expect(distanceM(ANKARA, moved)).toBeCloseTo(100, 2);
    expect(moved.longitude).toBeGreaterThan(ANKARA.longitude);
    expect(moved.latitude).toBe(ANKARA.latitude);
  });

  it('moves south and west for negative offsets', () => {
    const moved = offsetByMeters(ANKARA, -50, -50);
    expect(moved.latitude).toBeLessThan(ANKARA.latitude);
    expect(moved.longitude).toBeLessThan(ANKARA.longitude);
  });

  it('inverts toLocalMeters', () => {
    const target = { latitude: 39.9264, longitude: 32.8702 };
    const { east, north } = toLocalMeters(target, ANKARA);
    const roundTrip = offsetByMeters(ANKARA, east, north);

    expect(roundTrip.latitude).toBeCloseTo(target.latitude, 9);
    expect(roundTrip.longitude).toBeCloseTo(target.longitude, 9);
  });

  it('needs a wider longitude step away from the equator', () => {
    // The same eastward metres cost more degrees of longitude at latitude 40.
    const ankaraStep =
      offsetByMeters(ANKARA, 100, 0).longitude - ANKARA.longitude;
    const equatorStep =
      offsetByMeters(EQUATOR, 100, 0).longitude - EQUATOR.longitude;

    expect(ankaraStep).toBeGreaterThan(equatorStep);
  });
});
