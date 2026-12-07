import { CONTRAST_MIN, contrastRatio } from '@/theme/contrast';

import {
  MARKER_BODY,
  MARKER_LABEL,
  MARKER_RING,
  MARKER_START,
} from '../markerStyle';

const LEVELS = ['good', 'fair', 'poor', 'unknown'] as const;

describe('marker colours', () => {
  it('keeps the point number readable in sunlight', () => {
    // Near-black on white: the highest contrast the screen can give the one
    // value the surveyor reads while standing over a corner.
    expect(contrastRatio(MARKER_LABEL, MARKER_BODY)).toBeGreaterThanOrEqual(7);
  });

  it.each(LEVELS)(
    'the %s ring clears the non-text ratio against the marker body',
    (level) => {
      expect(
        contrastRatio(MARKER_RING[level], MARKER_BODY),
      ).toBeGreaterThanOrEqual(CONTRAST_MIN.nonText);
    },
  );

  it('gives every accuracy level a distinct ring', () => {
    const rings = LEVELS.map((level) => MARKER_RING[level]);
    expect(new Set(rings).size).toBe(LEVELS.length);
  });

  it('uses the spec accent for the start flag', () => {
    expect(MARKER_START).toBe('#F2A93B');
  });
});
