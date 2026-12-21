import {
  distanceM,
  findSelfIntersections,
  offsetByMeters,
  polygonAreaM2,
  toClosedRing,
} from '@/lib/geo';
import type { Point, TrackPoint } from '@/types/domain';

import { buildFreePolygon, freeWalkStats, partTrack } from '../freePolygon';

const ORIGIN = { latitude: 39.925101, longitude: 32.866012 };
const BASE_MS = Date.parse('2026-12-03T09:00:00.000Z');

function at(east: number, north: number) {
  return offsetByMeters(ORIGIN, east, north);
}

function track(
  east: number,
  north: number,
  secondsIn: number,
  segment = 0,
): TrackPoint {
  const position = at(east, north);
  return {
    latitude: position.latitude,
    longitude: position.longitude,
    accuracyM: 4,
    recordedAt: new Date(BASE_MS + secondsIn * 1000).toISOString(),
    segment,
  };
}

function marked(
  east: number,
  north: number,
  secondsIn: number,
  role: 'start' | 'corner',
  id: string,
): Point {
  const position = at(east, north);
  return {
    id,
    role,
    latitude: position.latitude,
    longitude: position.longitude,
    originalLatitude: null,
    originalLongitude: null,
    altitudeM: null,
    accuracyM: 3,
    spreadM: 0.4,
    sampleCount: 5,
    edited: false,
    capturedAt: new Date(BASE_MS + secondsIn * 1000).toISOString(),
  };
}

let counter = 0;
const nextId = () => `generated-${(counter += 1)}`;
beforeEach(() => {
  counter = 0;
});

describe('partTrack', () => {
  it('keeps the readings from the start point on', () => {
    const earlier = [track(0, 0, 1), track(2, 0, 2)];
    const later = [track(50, 0, 100, 1), track(52, 0, 101, 1)];
    const start = marked(50, 0, 99, 'start', 's2');
    expect(partTrack([...earlier, ...later], start)).toEqual(later);
  });

  it('has nothing before the start point is taken', () => {
    expect(partTrack([track(0, 0, 1)], null)).toEqual([]);
  });
});

describe('freeWalkStats', () => {
  it('is all zeroes for an empty walk', () => {
    expect(freeWalkStats([], null)).toEqual({
      walkedM: 0,
      maxDistanceFromStartM: 0,
    });
  });

  it('sums the distance walked', () => {
    const stats = freeWalkStats(
      [track(0, 0, 0), track(30, 0, 20), track(60, 0, 40)],
      at(0, 0),
    );
    expect(stats.walkedM).toBeCloseTo(60, 1);
  });

  it('does not count the gap across a pause', () => {
    // The surveyor resumed 50 m away; that stretch was never walked with the
    // app recording, so it must not be added.
    const stats = freeWalkStats(
      [track(0, 0, 0), track(20, 0, 15), track(70, 0, 400, 1)],
      at(0, 0),
    );
    expect(stats.walkedM).toBeCloseTo(20, 1);
  });

  it('reports the farthest the surveyor got from the start', () => {
    const stats = freeWalkStats(
      [track(0, 0, 0), track(40, 0, 30), track(10, 0, 60)],
      at(0, 0),
    );
    expect(stats.maxDistanceFromStartM).toBeCloseTo(40, 1);
  });

  it('reports no distance from start when there is no start point', () => {
    const stats = freeWalkStats([track(0, 0, 0), track(40, 0, 30)], null);
    expect(stats.maxDistanceFromStartM).toBe(0);
    expect(stats.walkedM).toBeCloseTo(40, 1);
  });
});

describe('buildFreePolygon', () => {
  it('returns nothing for an empty walk', () => {
    expect(
      buildFreePolygon({ marked: [], track: [], toleranceM: 1, nextId }),
    ).toEqual([]);
  });

  it('drops readings that sit on a straight stretch', () => {
    const start = marked(0, 0, 0, 'start', 'start-1');
    const walk = [
      track(10, 0, 10),
      track(20, 0, 20),
      track(30, 0, 30),
      track(40, 0, 40),
      // A real corner.
      track(40, 30, 70),
    ];

    const polygon = buildFreePolygon({
      marked: [start],
      track: walk,
      toleranceM: 1,
      nextId,
    });

    // The collinear middle of the first leg is gone; the corner survives.
    expect(polygon.length).toBeLessThan(walk.length + 1);
    expect(polygon.length).toBeGreaterThanOrEqual(3);
  });

  it('never discards the start point or a corner', () => {
    const start = marked(0, 0, 0, 'start', 'start-1');
    // A corner sitting exactly on a straight stretch: simplification would
    // drop it if it were not locked.
    const corner = marked(20, 0, 20, 'corner', 'corner-1');
    const walk = [
      track(10, 0, 10),
      track(20, 0, 20),
      track(30, 0, 30),
      track(40, 0, 40),
      track(40, 30, 70),
      track(0, 30, 100),
    ];

    const polygon = buildFreePolygon({
      marked: [start, corner],
      track: walk,
      toleranceM: 1,
      nextId,
    });

    expect(polygon.map((point) => point.id)).toContain('start-1');
    expect(polygon.map((point) => point.id)).toContain('corner-1');
  });

  it('keeps the marked points in the order they happened', () => {
    const start = marked(0, 0, 0, 'start', 'start-1');
    const firstCorner = marked(40, 0, 40, 'corner', 'corner-1');
    const secondCorner = marked(40, 30, 70, 'corner', 'corner-2');

    const polygon = buildFreePolygon({
      marked: [start, firstCorner, secondCorner],
      track: [track(20, 0, 20), track(40, 15, 55), track(0, 30, 100)],
      toleranceM: 1,
      nextId,
    });

    const ids = polygon.map((point) => point.id);
    expect(ids.indexOf('start-1')).toBeLessThan(ids.indexOf('corner-1'));
    expect(ids.indexOf('corner-1')).toBeLessThan(ids.indexOf('corner-2'));
  });

  it('labels surviving trail readings as track points', () => {
    const start = marked(0, 0, 0, 'start', 'start-1');
    const polygon = buildFreePolygon({
      marked: [start],
      track: [track(40, 0, 40), track(40, 30, 70), track(0, 30, 100)],
      toleranceM: 1,
      nextId,
    });

    const roles = polygon.map((point) => point.role);
    expect(roles[0]).toBe('start');
    expect(roles.slice(1).every((role) => role === 'track')).toBe(true);
  });

  it('marks a trail vertex as a single unaveraged reading', () => {
    const polygon = buildFreePolygon({
      marked: [marked(0, 0, 0, 'start', 'start-1')],
      track: [track(40, 0, 40), track(40, 30, 70), track(0, 30, 100)],
      toleranceM: 1,
      nextId,
    });

    const trailVertex = polygon.find((point) => point.role === 'track');
    expect(trailVertex?.sampleCount).toBe(1);
    expect(trailVertex?.spreadM).toBeNull();
  });

  it('keeps every reading when the tolerance is zero', () => {
    const walk = [track(10, 0, 10), track(20, 0, 20), track(20, 20, 40)];
    const polygon = buildFreePolygon({
      marked: [marked(0, 0, 0, 'start', 'start-1')],
      track: walk,
      toleranceM: 0,
      nextId,
    });

    expect(polygon).toHaveLength(walk.length + 1);
  });
});

/** The last side, walked south back to the start. */
const BACK_TO_START = [
  track(0, 16, 75),
  track(0, 12, 78),
  track(0, 8, 81),
  track(0, 4.5, 84),
  track(0, 1.5, 86),
];

/**
 * A 30 × 20 m walk as the free-mode hook records it. The trail lags behind
 * the surveyor, so it reaches each corner late: the reading taken while they
 * stand there sits short of the corner, yet comes after it in time, because
 * a corner is timed from the moment the stop began. The corner itself leans
 * half a metre towards the next side, from the readings taken as they left.
 * `lastSide` is the trail from the third corner on.
 */
function laggingWalk(lastSide: TrackPoint[] = BACK_TO_START) {
  const start = marked(0, 0, 0, 'start', 'start-1');
  const corners = [
    marked(30, 0.5, 22, 'corner', 'corner-1'),
    marked(29.5, 20, 41, 'corner', 'corner-2'),
    marked(0, 19.5, 66, 'corner', 'corner-3'),
  ];
  const trail = [
    ...[3, 7, 11, 15, 19, 23, 27].map((east, i) => track(east, 0, 3 + 3 * i)),
    track(28.6, 0, 24),
    ...[4, 8, 12, 16].map((north, i) => track(30, north, 31 + 3 * i)),
    track(30, 18.6, 43),
    ...[26, 22, 18, 14, 10, 6].map((east, i) => track(east, 20, 50 + 3 * i)),
    track(1.4, 20, 68),
    ...lastSide,
  ];
  return { marked: [start, ...corners], track: trail };
}

function crossings(polygon: readonly Point[]) {
  return findSelfIntersections(toClosedRing(polygon));
}

describe('buildFreePolygon at the corners and the start', () => {
  it('does not step back at a corner the trail reached late', () => {
    const polygon = buildFreePolygon({ ...laggingWalk(), toleranceM: 1, nextId });

    expect(crossings(polygon)).toEqual([]);
    expect(polygon.map((point) => point.id)).toEqual(
      expect.arrayContaining(['start-1', 'corner-1', 'corner-2', 'corner-3']),
    );
    // Nothing but the stray readings went: about 30 × 19.5 m is left.
    expect(polygonAreaM2(polygon)).toBeGreaterThan(570);
  });

  it('lets the start point stand for the way back into it', () => {
    // The surveyor walked on past the flag before pressing Alanı Kapat.
    const walk = laggingWalk([
      ...BACK_TO_START.slice(0, 4),
      track(0.6, 2, 85),
      track(0.9, -1, 86),
    ]);
    const polygon = buildFreePolygon({ ...walk, toleranceM: 1, nextId });

    expect(crossings(polygon)).toEqual([]);
    // Nothing within 4 m of the start is left at the end of the ring.
    const last = polygon.at(-1);
    expect(last && distanceM(last, at(0, 0))).toBeGreaterThanOrEqual(4);
  });

  it('keeps the far end of a walk closed with a straight line', () => {
    // Düz Çizgiyle Kapat 12 m short of the start: that gap is the surveyor's
    // choice, and the end of the walk stays where they stood.
    const walk = laggingWalk(BACK_TO_START.slice(0, 2));
    const polygon = buildFreePolygon({ ...walk, toleranceM: 1, nextId });

    const last = polygon.at(-1);
    expect(last && distanceM(last, at(0, 12))).toBeLessThan(0.01);
  });

  it('keeps the start point first even when the GPS clock runs behind', () => {
    // On Android the start point is timed by the phone and the trail by the
    // GPS, which can be a second apart.
    const polygon = buildFreePolygon({
      marked: [marked(0, 0, 5, 'start', 'start-1')],
      track: [track(6, 0, 4), track(20, 0, 15), track(20, 20, 35), track(0, 20, 55)],
      toleranceM: 1,
      nextId,
    });

    expect(polygon[0]?.id).toBe('start-1');
  });

  it('cuts out a small wobble where the trail crossed itself', () => {
    const start = marked(0, 0, 0, 'start', 'start-1');
    const walk = [
      track(10, 0, 8),
      // The trail swings out and back across its own path: a loop of about
      // one and a half square metres.
      track(13, 2, 11),
      track(11, 2.5, 13),
      track(12, -0.5, 15),
      track(20, 0, 20),
      track(20, 20, 40),
      track(0, 20, 60),
      track(0, 10, 70),
    ];

    const polygon = buildFreePolygon({ marked: [start], track: walk, toleranceM: 1, nextId });

    expect(crossings(polygon)).toEqual([]);
    expect(polygon[0]?.id).toBe('start-1');
  });
});
