import { useEffect, useState } from 'react';

import { useLocation } from './LocationProvider';

/**
 * How long the fix must stay on one side of the threshold before the answer
 * changes. Accuracy near the threshold swings every second, and a warning
 * that blinks on and off is one nobody can read.
 */
export const WEAK_SIGNAL_SETTLE_MS = 3000;

/**
 * True while the current fix is worse than `thresholdM`, once that has held
 * for `WEAK_SIGNAL_SETTLE_MS`. False without a fix: having none is reported
 * as "searching", not as weak.
 */
export function useWeakSignal(thresholdM: number): boolean {
  const { fix } = useLocation();
  const accuracyM = fix?.accuracyM ?? null;
  const poor = accuracyM !== null && accuracyM > thresholdM;

  const [weak, setWeak] = useState(false);
  useEffect(() => {
    if (poor === weak) return;
    const timer = setTimeout(() => setWeak(poor), WEAK_SIGNAL_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [poor, weak]);

  // Losing the fix ends the warning at once; the searching message takes over.
  return weak && fix !== null;
}
