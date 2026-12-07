import { toLocalMeters, toPosition, type LatLng, type Position } from './coordinates';

/** Two edges that touch or cross: each named by the vertex it starts at. */
type Crossing = { first: number; second: number; at: Position };

/**
 * Cuts the small loops out of a ring that crosses itself.
 *
 * A walked boundary can cross itself where the trail wobbles back over a
 * spot it has just passed; a few centimetres of GPS noise are enough. A
 * crossing splits the ring in two, and the smaller loop is cut away, but
 * only up to `maxLoopAreaM2`. A larger loop is left alone, so validation
 * still reports the crossing instead of part of the area quietly vanishing.
 * The smallest loop goes first, so a tangle of several unravels from the
 * inside, where each loop is a plain one whose size is easy to tell.
 *
 * `lockedIndices` are never removed, so a loop holding nothing else stays.
 *
 * Crossings are found with the test `findSelfIntersections` uses (Turf's
 * kinks), on the same rounded positions, so what validation would flag is
 * what gets cut.
 */
export function removeSmallLoops<T extends LatLng>(
  points: readonly T[],
  maxLoopAreaM2: number,
  lockedIndices: readonly number[] = [],
): T[] {
  const locked = new Set(lockedIndices);
  let ring = points.map((point, index) => ({ point, locked: locked.has(index) }));

  // Each pass removes at least one vertex or stops, so this ends.
  while (ring.length > 3) {
    const vertices = ring.map((vertex) => vertex.point);

    let cut: { indices: Set<number>; areaM2: number } | null = null;
    for (const crossing of findCrossings(vertices.map(toPosition))) {
      const loop = smallerLoop(vertices, crossing);
      if (loop.areaM2 > maxLoopAreaM2) continue;
      if (cut && cut.areaM2 <= loop.areaM2) continue;

      const removable = loop.indices.filter(
        (index) => ring[index]?.locked === false,
      );
      if (removable.length === 0 || ring.length - removable.length < 3) continue;
      cut = { indices: new Set(removable), areaM2: loop.areaM2 };
    }
    if (!cut) break;

    const { indices } = cut;
    ring = ring.filter((_, index) => !indices.has(index));
  }

  return ring.map((vertex) => vertex.point);
}

/** Every pair of non-adjacent edges that touch or cross, as kinks pairs them. */
function findCrossings(positions: readonly Position[]): Crossing[] {
  const count = positions.length;
  const found: Crossing[] = [];

  for (let first = 0; first < count; first += 1) {
    for (let second = first + 2; second < count; second += 1) {
      // The closing edge and the first edge meet at the first vertex.
      if (first === 0 && second === count - 1) continue;

      const at = edgeIntersection(
        positions[first],
        positions[(first + 1) % count],
        positions[second],
        positions[(second + 1) % count],
      );
      if (at) found.push({ first, second, at });
    }
  }

  return found;
}

/**
 * Where edges a and b meet, with ends included, or null. The same arithmetic
 * as Turf's kinks, so both agree to the last bit on what counts as a crossing.
 */
function edgeIntersection(
  aStart: Position | undefined,
  aEnd: Position | undefined,
  bStart: Position | undefined,
  bEnd: Position | undefined,
): Position | null {
  if (!aStart || !aEnd || !bStart || !bEnd) return null;

  const denominator =
    (bEnd[1] - bStart[1]) * (aEnd[0] - aStart[0]) -
    (bEnd[0] - bStart[0]) * (aEnd[1] - aStart[1]);
  if (denominator === 0) return null;

  const dy = aStart[1] - bStart[1];
  const dx = aStart[0] - bStart[0];
  const alongA =
    ((bEnd[0] - bStart[0]) * dy - (bEnd[1] - bStart[1]) * dx) / denominator;
  const alongB =
    ((aEnd[0] - aStart[0]) * dy - (aEnd[1] - aStart[1]) * dx) / denominator;
  if (alongA < 0 || alongA > 1 || alongB < 0 || alongB > 1) return null;

  return [
    aStart[0] + alongA * (aEnd[0] - aStart[0]),
    aStart[1] + alongA * (aEnd[1] - aStart[1]),
  ];
}

/**
 * A crossing splits the ring into two loops: the vertices between the two
 * edges, and the rest. Returns the one with the smaller area bound.
 */
function smallerLoop(
  vertices: readonly LatLng[],
  crossing: Crossing,
): { indices: number[]; areaM2: number } {
  const count = vertices.length;
  const inner: number[] = [];
  for (let index = crossing.first + 1; index <= crossing.second; index += 1) {
    inner.push(index);
  }
  const outer: number[] = [];
  for (let index = crossing.second + 1; index < count; index += 1) {
    outer.push(index);
  }
  for (let index = 0; index <= crossing.first; index += 1) {
    outer.push(index);
  }

  const at: LatLng = { longitude: crossing.at[0], latitude: crossing.at[1] };
  const areaOf = (indices: readonly number[]) =>
    loopAreaBoundM2(
      at,
      indices
        .map((index) => vertices[index])
        .filter((vertex): vertex is LatLng => vertex !== undefined),
    );

  const innerArea = areaOf(inner);
  const outerArea = areaOf(outer);
  return innerArea <= outerArea
    ? { indices: inner, areaM2: innerArea }
    : { indices: outer, areaM2: outerArea };
}

/**
 * An upper bound on the area of the loop that runs from the crossing point
 * through `loop` and back: the triangles fanned out from the crossing point,
 * each counted as positive. A plain signed area would let a loop that
 * crosses itself again look small, its lobes cancelling out, and a large
 * piece of the area could be cut away for it.
 */
function loopAreaBoundM2(at: LatLng, loop: readonly LatLng[]): number {
  const planar = loop.map((vertex) => toLocalMeters(vertex, at));
  let total = 0;
  for (let index = 0; index + 1 < planar.length; index += 1) {
    const current = planar[index];
    const next = planar[index + 1];
    if (!current || !next) continue;
    total += Math.abs(current.east * next.north - next.east * current.north) / 2;
  }
  return total;
}
