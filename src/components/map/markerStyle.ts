import type { AccuracyLevel } from '@/features/location';

/**
 * Marker colours are fixed rather than themed: a marker sits on satellite
 * photography, which looks the same in light and dark mode, so a themed
 * marker would only be harder to read in one of them.
 *
 * Each marker is a white disc with a coloured ring. The ring carries the
 * accuracy state and clears the 3:1 non-text ratio against the white body; the
 * number inside is near-black on white at about 18:1, which is what makes it
 * readable in direct sunlight. `markerStyle-test.ts` measures both.
 */

export const MARKER_BODY = '#FFFFFF';
export const MARKER_LABEL = '#101A18';

/** Hairline so a white marker does not vanish over pale ground or snow. */
export const MARKER_OUTLINE = 'rgba(16, 26, 24, 0.55)';

/** Green at or under 5 m, amber up to the user's threshold, red above it. */
export const MARKER_RING: Record<AccuracyLevel, string> = {
  good: '#1E9E5A',
  // Darker than the UI's warning hue, which is too pale to clear 3:1 on white.
  fair: '#BD8600',
  poor: '#D64545',
  unknown: '#636F6C',
};

/** Start-point flag in free mode. */
export const MARKER_START = '#F2A93B';

export const MARKER_SIZE = 30;
export const MARKER_RING_WIDTH = 4;
