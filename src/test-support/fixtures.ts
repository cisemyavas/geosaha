import { offsetByMeters, type LatLng } from '@/lib/geo/coordinates';
import type { Area, Point } from '@/types/domain';

/** Reference point in Ankara, where the spec's example areas sit. */
export const ANKARA: LatLng = { latitude: 39.9251, longitude: 32.866 };

export function makePoint(overrides: Partial<Point> & Pick<Point, 'id'>): Point {
  return {
    role: 'corner',
    latitude: ANKARA.latitude,
    longitude: ANKARA.longitude,
    originalLatitude: null,
    originalLongitude: null,
    altitudeM: null,
    accuracyM: 3,
    spreadM: null,
    sampleCount: 5,
    edited: false,
    capturedAt: '2026-12-03T09:14:05.000Z',
    ...overrides,
  };
}

/** Four corners of a square with the given side, south-west corner first. */
export function squarePoints(
  sideM: number,
  idPrefix: string,
  origin: LatLng = ANKARA,
): Point[] {
  return [
    [0, 0],
    [sideM, 0],
    [sideM, sideM],
    [0, sideM],
  ].map(([east = 0, north = 0], index) =>
    makePoint({
      id: `${idPrefix}${index + 1}`,
      ...offsetByMeters(origin, east, north),
    }),
  );
}

/** A saved single-part area; give `parts` to make a region. */
export function makeArea(overrides: Partial<Area> & Pick<Area, 'id'>): Area {
  const timestamp = '2026-12-03T09:23:05.000Z';
  return {
    externalId: null,
    name: overrides.id,
    mode: 'quad',
    parts: [
      {
        id: `${overrides.id}-1`,
        points: squarePoints(10, `${overrides.id}-p`),
        side: null,
      },
    ],
    trackPointCount: 0,
    activeDurationSec: 540,
    startedAt: '2026-12-03T09:14:05.000Z',
    finishedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  };
}
