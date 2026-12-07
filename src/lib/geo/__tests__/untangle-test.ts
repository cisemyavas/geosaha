import { offsetByMeters, toClosedRing, type LatLng } from '../coordinates';
import { polygonAreaM2 } from '../measure';
import { removeSmallLoops } from '../untangle';
import { findSelfIntersections } from '../validate';

const ORIGIN: LatLng = { latitude: 39.9251, longitude: 32.866 };

function at(east: number, north: number): LatLng {
  return offsetByMeters(ORIGIN, east, north);
}

function crossings(points: readonly LatLng[]) {
  return findSelfIntersections(toClosedRing(points));
}

/**
 * A 20 m square whose first side runs on to a corner at (20, 0.5), then
 * comes back past it with a trail reading at (18.6, 0): the edge leaving
 * that reading crosses the side.
 */
const STEP_BACK = [
  at(0, 0),
  at(20, 0.5),
  at(18.6, 0),
  at(20, 4),
  at(20, 20),
  at(0, 20),
];

describe('removeSmallLoops', () => {
  it('leaves a ring that does not cross itself as it is', () => {
    const square = [at(0, 0), at(20, 0), at(20, 20), at(0, 20)];
    expect(removeSmallLoops(square, 10)).toEqual(square);
  });

  it('cuts a small wobble out of a side', () => {
    const ring = [
      at(0, 0),
      at(10, 0),
      // Out and back across its own path: a loop of about 1.4 m².
      at(13, 2),
      at(11, 2.5),
      at(12, -0.5),
      at(20, 0),
      at(20, 20),
      at(0, 20),
    ];
    expect(crossings(ring)).not.toEqual([]);

    const result = removeSmallLoops(ring, 10);

    expect(crossings(result)).toEqual([]);
    expect(polygonAreaM2(result)).toBeGreaterThan(395);
  });

  it('unravels a tangle from the inside', () => {
    const ring = [
      at(0, 0),
      at(10, 0),
      // Out across the side and back, with a small twist on the way: the
      // twist is under a square metre, and the loop around it only looks
      // small once the twist is gone.
      at(14, 2),
      at(11, 3),
      at(13, 3.5),
      at(12, 1.8),
      at(12.5, -0.5),
      at(20, 0),
      at(20, 20),
      at(0, 20),
    ];
    expect(crossings(ring)).toHaveLength(2);

    const result = removeSmallLoops(ring, 3);

    expect(crossings(result)).toEqual([]);
    expect(result).toEqual([ring[0], ring[1], ring[6], ring[7], ring[8], ring[9]]);
  });

  it('removes the trail reading but never a locked corner', () => {
    const result = removeSmallLoops(STEP_BACK, 10, [0, 1]);

    expect(crossings(result)).toEqual([]);
    expect(result).toContain(STEP_BACK[1]);
    expect(result).not.toContain(STEP_BACK[2]);
  });

  it('leaves a crossing whose loop holds only locked points', () => {
    expect(removeSmallLoops(STEP_BACK, 10, [0, 1, 2])).toEqual(STEP_BACK);
  });

  it('leaves a loop larger than the limit, so validation still reports it', () => {
    const bowTie = [at(0, 0), at(20, 20), at(20, 0), at(0, 20)];
    expect(removeSmallLoops(bowTie, 10)).toEqual(bowTie);
  });

  it('does not take a loop that crosses itself again for a small one', () => {
    // The loop between (50, 0) and the edge that comes back down across the
    // first side is a figure of eight of about 95 m². Its two lobes turn
    // opposite ways, so a signed area would make it about 9 m².
    const ring = [
      at(0, 0),
      at(50, 0),
      at(40, 20),
      at(50, 20),
      at(40, -2),
      at(100, 0),
      at(100, 100),
      at(0, 100),
    ];
    expect(removeSmallLoops(ring, 10)).toEqual(ring);
  });
});
