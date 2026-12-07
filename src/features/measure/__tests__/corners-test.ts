import { offsetByMeters } from '@/lib/geo/coordinates';
import { orderCornersByAngle } from '@/lib/geo/quad';
import { ANKARA, makePoint } from '@/test-support/fixtures';

import { withoutLastCaptured } from '../corners';

/** A corner of a 30 m square, captured `second` seconds into the walk. */
function corner(id: string, east: number, north: number, second: number) {
  return makePoint({
    id,
    ...offsetByMeters(ANKARA, east, north),
    capturedAt: new Date(Date.UTC(2026, 11, 4, 9, 0, second)).toISOString(),
  });
}

describe('withoutLastCaptured', () => {
  it('drops the last corner of a list still in capture order', () => {
    const corners = [corner('a', 0, 0, 1), corner('b', 30, 0, 2), corner('c', 30, 30, 3)];
    expect(withoutLastCaptured(corners).map((point) => point.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('drops the corner captured last after the fourth reordered the list', () => {
    // Marked diagonally: the fourth corner (d) sits between a and b by angle,
    // so after reordering it is no longer at the end of the list.
    const captured = [
      corner('a', 0, 0, 1),
      corner('b', 30, 30, 2),
      corner('c', 0, 30, 3),
      corner('d', 30, 0, 4),
    ];
    const ordered = orderCornersByAngle(captured);
    expect(ordered.reordered).toBe(true);
    expect(ordered.points.at(-1)?.id).not.toBe('d');

    const kept = withoutLastCaptured(ordered.points).map((point) => point.id);
    expect(kept).toHaveLength(3);
    expect(kept).not.toContain('d');
  });

  it('drops the later entry when two share a capture time', () => {
    const corners = [corner('a', 0, 0, 5), corner('b', 30, 0, 5)];
    expect(withoutLastCaptured(corners).map((point) => point.id)).toEqual(['a']);
  });

  it('treats an unreadable time as the oldest', () => {
    const corners = [corner('a', 0, 0, 1), makePoint({ id: 'x', capturedAt: '?' })];
    expect(withoutLastCaptured(corners).map((point) => point.id)).toEqual(['x']);
  });

  it('returns an empty list for no points', () => {
    expect(withoutLastCaptured([])).toEqual([]);
  });
});
