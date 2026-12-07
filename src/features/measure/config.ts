/**
 * How long a point is sampled. The capture ends at `minMs` once the fix has
 * settled; without settling it runs on to `maxMs`. A `settle` capture then
 * holds the point back for the surveyor to accept or redo, instead of
 * saving it on its own.
 */
export type CaptureProfile = {
  minMs: number;
  maxMs: number;
  settle: boolean;
};

/**
 * Measuring rules that used to be user settings.
 *
 * The design review of 2026-12-04 removed the settings screen, so they are
 * fixed here. Keeping them in one place means a field phone can no longer be
 * left on a value someone picked once and forgot.
 */
export const MEASURE_CONFIG = {
  /** GPS readings worse than this are flagged, in metres. */
  accuracyThresholdM: 10,
  /**
   * A corner or the start point. Ten seconds rather than five readings: a
   * phone that has just stopped walking keeps drifting for several seconds,
   * and the goal is the best accuracy the phone can give.
   */
  cornerCapture: { minMs: 10_000, maxMs: 20_000, settle: true },
  /**
   * How close to the start the surveyor must be to close the area, in
   * metres; it widens with a poor fix up to `MAX_CLOSURE_RADIUS_M`.
   */
  closureRadiusM: 5,
  /** Douglas–Peucker tolerance, in metres. */
  simplifyToleranceM: 1,
} as const;
