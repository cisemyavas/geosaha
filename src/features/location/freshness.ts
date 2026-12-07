/**
 * A reading older than this when it arrives is a cached position, not where
 * the phone is now. iOS in particular hands one over as the first update
 * after the subscription starts.
 */
export const STALE_FIX_MS = 15_000;

/**
 * Stale readings dropped in a row before the next one is let through anyway.
 * A cached position comes once; a steady stream of "old" readings means the
 * phone's clock is off, and refusing them all would leave the app without
 * any location at all.
 */
export const MAX_STALE_IN_A_ROW = 3;

/**
 * Whether to use a reading, given how many have just been dropped as stale.
 * Both the reading's timestamp and `nowMs` are epoch milliseconds.
 */
export function isFreshReading(
  timestampMs: number,
  nowMs: number,
  staleInARow: number,
): boolean {
  if (nowMs - timestampMs <= STALE_FIX_MS) return true;
  return staleInARow >= MAX_STALE_IN_A_ROW;
}
