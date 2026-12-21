import {
  distanceM,
  removeSmallLoops,
  simplifyPathMeters,
  type LatLng,
} from '@/lib/geo';
import { createId } from '@/lib/id';
import type { Point, TrackPoint } from '@/types/domain';

import { STOP_LEAVE_M } from './autoCorner';

/**
 * Trail readings closer than this to a marked point, next to it in the walk,
 * only repeat that spot: the marked point, averaged while standing still,
 * stands for them. The stop's own allowance for a phone held still.
 */
export const MARKED_CLEARANCE_M = STOP_LEAVE_M;

/**
 * The largest loop cut out where the trail crossed itself, in square metres.
 * That much is GPS wobble, about a 3 × 3 m square; a larger crossing is left
 * for validation to report, so no real piece of the area quietly goes.
 */
export const MAX_LOOP_AREA_M2 = 10;

/** One element of the walk, in the order it happened. */
type Node =
  | { kind: 'marked'; at: number; point: Point }
  | { kind: 'track'; at: number; track: TrackPoint };

function isStart(node: Node): boolean {
  return node.kind === 'marked' && node.point.role === 'start';
}

export type FreeWalkStats = {
  /** Distance actually walked, paused gaps excluded. */
  walkedM: number;
  /** Farthest the surveyor got from the start during the walk. */
  maxDistanceFromStartM: number;
};

/**
 * The trail of the area being walked now. A region keeps one trail for all
 * its areas, and each area starts at its own start point, so the readings
 * before that point belong to the areas already finished.
 */
export function partTrack(
  track: readonly TrackPoint[],
  start: Pick<Point, 'capturedAt'> | null,
): TrackPoint[] {
  if (!start) return [];
  const from = Date.parse(start.capturedAt);
  return track.filter((point) => Date.parse(point.recordedAt) >= from);
}

/**
 * Totals for the live readout and the closure rule.
 *
 * Distance is summed within each segment: the trail gains a new segment on
 * every resume, and joining across a pause would count ground the surveyor
 * never walked.
 */
export function freeWalkStats(
  track: readonly TrackPoint[],
  start: LatLng | null,
): FreeWalkStats {
  let walkedM = 0;
  let maxDistanceFromStartM = 0;
  let previous: TrackPoint | null = null;

  for (const point of track) {
    if (previous && previous.segment === point.segment) {
      walkedM += distanceM(previous, point);
    }
    if (start) {
      maxDistanceFromStartM = Math.max(
        maxDistanceFromStartM,
        distanceM(start, point),
      );
    }
    previous = point;
  }

  return { walkedM, maxDistanceFromStartM };
}

export type BuildFreePolygonInput = {
  /** The start point and every corner marked by standing still. */
  marked: readonly Point[];
  track: readonly TrackPoint[];
  /** Douglas–Peucker tolerance in metres. */
  toleranceM: number;
  /** Injectable for tests; defaults to a UUID. */
  nextId?: () => string;
};

/**
 * Turns the walk into polygon vertices.
 *
 * The start point and the corners are merged into the trail in the order
 * they happened and then locked, so simplification can never discard a
 * corner the surveyor stood at. Everything that survives from the raw trail
 * becomes a `track` vertex.
 *
 * The trail lags behind the surveyor, so next to a marked point its readings
 * only repeat that spot, late: the one taken while standing at a corner
 * comes after the corner yet sits short of it, and the boundary would step
 * back and cross itself there. Those readings are dropped and the marked
 * point stands for them; the start point does the same at both ends of the
 * walk. Any small loop still left where the trail crossed itself is cut out.
 *
 * Otherwise the final trail reading is kept as-is: the ring's closing edge
 * runs from it straight to the start, across the gap the surveyor chose not
 * to walk, and shortening it would invent boundary they never visited.
 */
export function buildFreePolygon(input: BuildFreePolygonInput): Point[] {
  const { marked, track, toleranceM, nextId = createId } = input;

  const nodes = dropTrailAtMarkedPoints(walkOrder(marked, track));
  if (nodes.length === 0) return [];

  // The index travels with each vertex, so the survivors map straight back to
  // their nodes without relying on object identity.
  const path: (LatLng & { index: number })[] = nodes.map((node, index) =>
    node.kind === 'marked'
      ? {
          latitude: node.point.latitude,
          longitude: node.point.longitude,
          index,
        }
      : {
          latitude: node.track.latitude,
          longitude: node.track.longitude,
          index,
        },
  );

  const lockedIndices = nodes
    .map((node, index) => (node.kind === 'marked' ? index : -1))
    .filter((index) => index >= 0);

  const kept = simplifyPathMeters(path, toleranceM, lockedIndices);

  const result: Point[] = [];
  for (const vertex of kept) {
    const node = nodes[vertex.index];
    if (!node) continue;

    if (node.kind === 'marked') {
      result.push(node.point);
      continue;
    }

    result.push({
      id: nextId(),
      role: 'track',
      latitude: node.track.latitude,
      longitude: node.track.longitude,
      originalLatitude: null,
      originalLongitude: null,
      altitudeM: null,
      accuracyM: node.track.accuracyM,
      // A trail vertex is one reading, not an average, and that difference
      // belongs in the export rather than being papered over.
      spreadM: null,
      sampleCount: 1,
      edited: false,
      capturedAt: node.track.recordedAt,
    });
  }

  return removeSmallLoops(
    result,
    MAX_LOOP_AREA_M2,
    result.flatMap((point, index) => (point.role === 'track' ? [] : [index])),
  );
}

/**
 * The walk in the order it happened. The start point comes first whatever
 * its time says: it is timed by the phone's clock and the trail by the GPS,
 * which on Android can be a second or two apart.
 */
function walkOrder(marked: readonly Point[], track: readonly TrackPoint[]): Node[] {
  const nodes: Node[] = [
    ...marked.map(
      (point): Node => ({
        kind: 'marked',
        at: Date.parse(point.capturedAt),
        point,
      }),
    ),
    ...track.map(
      (point): Node => ({
        kind: 'track',
        at: Date.parse(point.recordedAt),
        track: point,
      }),
    ),
  ];

  // A stable sort keeps a corner after the trail reading it was marked on
  // when both carry the same millisecond.
  return nodes.sort((a, b) => {
    if (isStart(a) !== isStart(b)) return isStart(a) ? -1 : 1;
    return a.at - b.at;
  });
}

/**
 * Drops the trail readings next to each marked point, in walk order, for as
 * long as they stay within `MARKED_CLEARANCE_M` of it. The end of the walk
 * comes back into the start, so the readings on the way in go as well.
 */
function dropTrailAtMarkedPoints(nodes: readonly Node[]): Node[] {
  const dropped = new Set<number>();

  // Steps away from a marked point until a reading is clear of it, or the
  // next node is another marked point.
  const dropRun = (from: number, step: 1 | -1, point: LatLng) => {
    for (let index = from; index >= 0 && index < nodes.length; index += step) {
      const node = nodes[index];
      if (node?.kind !== 'track') return;
      if (distanceM(node.track, point) >= MARKED_CLEARANCE_M) return;
      dropped.add(index);
    }
  };

  nodes.forEach((node, index) => {
    if (node.kind !== 'marked') return;
    dropRun(index - 1, -1, node.point);
    dropRun(index + 1, 1, node.point);
  });

  const start = nodes.find(isStart);
  if (start?.kind === 'marked') dropRun(nodes.length - 1, -1, start.point);

  return nodes.filter((_, index) => !dropped.has(index));
}
