import type { Point } from '@/types/domain';

/**
 * Something that just happened and is said in the guide card, because a buzz
 * alone is easy to miss in the field. `cornerAdded` and `trackGap` belong to
 * free mode: a corner marked by standing still, and a return to the app after
 * time away that was not recorded.
 */
export type MeasureEvent =
  | 'captureFailed'
  | 'cornerRemoved'
  | 'cornerAdded'
  | 'trackGap';

function capturedMs(point: Point): number {
  const ms = Date.parse(point.capturedAt);
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms;
}

/**
 * The points without the one captured last.
 *
 * Not simply the last in the list: the fourth corner reorders the list by
 * angle, after which the last entry can be any corner. Removing that one made
 * "Son Köşeyi Yeniden Ölç" throw away a corner the surveyor had not asked to
 * redo. On a tie the later entry goes.
 */
export function withoutLastCaptured(points: readonly Point[]): Point[] {
  let latest = -1;
  let latestMs = Number.NEGATIVE_INFINITY;
  points.forEach((point, index) => {
    const ms = capturedMs(point);
    if (latest === -1 || ms >= latestMs) {
      latest = index;
      latestMs = ms;
    }
  });
  return points.filter((_, index) => index !== latest);
}
