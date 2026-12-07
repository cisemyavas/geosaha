import { useCallback, useEffect, useRef, useState } from 'react';

import { useLocation } from '@/features/location';
import type { Point, PointRole } from '@/types/domain';

import { MEASURE_CONFIG, type CaptureProfile } from './config';
import { hapticError, hapticWarning } from './haptics';
import { useGpsAveraging, type SamplingProgress } from './useGpsAveraging';

export type PointCapture = {
  progress: SamplingProgress | null;
  /**
   * A point whose fix never settled, held until the surveyor accepts it
   * ("Yine de Kaydet") or takes it again.
   */
  pending: Point | null;
  /** The last attempt found no GPS reading at all. */
  failed: boolean;
  /** Samples a point; a settled one goes straight to `onCaptured`. */
  take: () => Promise<void>;
  acceptPending: () => void;
  /** Forgets a held point and a failure, e.g. after an undo. */
  reset: () => void;
};

/**
 * One point taken the careful way: sampled for as long as `profile` says,
 * saved at once when the fix settled, and otherwise held back for the
 * surveyor to decide, so no unsettled point is saved without their say.
 */
export function usePointCapture(
  role: PointRole,
  profile: CaptureProfile,
  onCaptured: (point: Point) => void,
): PointCapture {
  const { status, fix } = useLocation();
  const { progress, capture } = useGpsAveraging(MEASURE_CONFIG.accuracyThresholdM);
  const [pending, setPending] = useState<Point | null>(null);
  const [failed, setFailed] = useState(false);
  // The disabled button only takes effect after a render; a second tap in the
  // same frame would otherwise start a second capture.
  const running = useRef(false);

  // Leaving the screen mid-capture cancels it; that is the surveyor's doing,
  // not a failure, so it must not buzz once the screen is gone.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const take = useCallback(async () => {
    if (running.current) return;
    setPending(null);

    if (status !== 'ready' || !fix) {
      setFailed(true);
      hapticError();
      return;
    }

    running.current = true;
    const result = await capture(role, profile);
    running.current = false;
    if (!mounted.current) return;

    if (!result) {
      setFailed(true);
      hapticError();
      return;
    }
    setFailed(false);

    if (!result.settled) {
      setPending(result.point);
      hapticWarning();
      return;
    }
    onCaptured(result.point);
  }, [status, fix, capture, role, profile, onCaptured]);

  const acceptPending = useCallback(() => {
    if (!pending) return;
    setPending(null);
    onCaptured(pending);
  }, [pending, onCaptured]);

  const reset = useCallback(() => {
    setPending(null);
    setFailed(false);
  }, []);

  return { progress, pending, failed, take, acceptPending, reset };
}
