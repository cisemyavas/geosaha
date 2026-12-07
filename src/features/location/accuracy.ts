export type AccuracyLevel = 'good' | 'fair' | 'poor' | 'unknown';

/** Below this the fix is good whatever the threshold. */
export const GOOD_ACCURACY_M = 5;

/**
 * Grades a fix for point colouring: green at or under 5 m, amber up to the
 * threshold, red above it.
 */
export function accuracyLevel(
  accuracyM: number | null,
  thresholdM: number,
): AccuracyLevel {
  if (accuracyM === null || !Number.isFinite(accuracyM)) return 'unknown';
  if (accuracyM <= GOOD_ACCURACY_M) return 'good';
  if (accuracyM <= thresholdM) return 'fair';
  return 'poor';
}
