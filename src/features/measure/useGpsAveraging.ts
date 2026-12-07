import { useCallback, useEffect, useRef, useState } from 'react';

import { useLocation } from '@/features/location';
import { createId } from '@/lib/id';
import { averageSamples, checkSettled, type GpsSample } from '@/lib/geo';
import type { Point, PointRole } from '@/types/domain';

import type { CaptureProfile } from './config';

/** How often the shared subscription is checked for a new reading. */
const POLL_MS = 150;

/** The progress ring is redrawn at most this often; the map re-renders with it. */
const PROGRESS_STEP_MS = 250;

export type SamplingProgress = {
  /** 0…1 of the longest the capture can take. */
  fraction: number;
  /** Whole seconds so far, for the ring's caption. */
  seconds: number;
  /** Past the minimum time and still waiting for the fix to settle. */
  settling: boolean;
};

export type CaptureResult = {
  point: Point;
  /** False when the fix never settled; the point is then the surveyor's call. */
  settled: boolean;
};

export type GpsAveraging = {
  /** Non-null while a capture runs; drives the progress ring. */
  progress: SamplingProgress | null;
  /**
   * Collects readings from the shared subscription for as long as `profile`
   * says, and averages them. Resolves null if no reading arrived at all.
   */
  capture: (role: PointRole, profile: CaptureProfile) => Promise<CaptureResult | null>;
  cancel: () => void;
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Takes a point as a timed burst of readings rather than one instant fix.
 * Readings come from the app's single location subscription — this hook
 * never opens another one.
 */
export function useGpsAveraging(accuracyThresholdM: number): GpsAveraging {
  const { fix } = useLocation();
  const [progress, setProgress] = useState<SamplingProgress | null>(null);

  // The capture loop reads the newest fix through a ref: putting `fix` in the
  // loop's closure would freeze it at the value from the render that started it.
  const latestFix = useRef(fix);
  useEffect(() => {
    latestFix.current = fix;
  }, [fix]);

  const cancelled = useRef(false);
  const threshold = useRef(accuracyThresholdM);
  useEffect(() => {
    threshold.current = accuracyThresholdM;
  }, [accuracyThresholdM]);

  useEffect(() => {
    return () => {
      cancelled.current = true;
    };
  }, []);

  const cancel = useCallback(() => {
    cancelled.current = true;
    setProgress(null);
  }, []);

  const capture = useCallback(
    async (role: PointRole, profile: CaptureProfile): Promise<CaptureResult | null> => {
      cancelled.current = false;
      const samples: GpsSample[] = [];
      const startedAt = Date.now();
      const deadline = startedAt + profile.maxMs;

      // The reading already in hand was taken before the tap, most likely
      // while the surveyor was still walking up, so it is skipped. Comparing
      // timestamps to it rather than to the clock keeps a phone with a wrong
      // clock working.
      let lastTimestamp = latestFix.current?.timestamp ?? -1;
      let settled = !profile.settle;
      let shownStep = -1;

      setProgress({ fraction: 0, seconds: 0, settling: false });

      while (Date.now() < deadline) {
        if (cancelled.current) {
          setProgress(null);
          return null;
        }

        const reading = latestFix.current;
        const fresh = reading !== null && reading.timestamp > lastTimestamp;
        if (fresh) {
          lastTimestamp = reading.timestamp;
          samples.push({
            latitude: reading.latitude,
            longitude: reading.longitude,
            accuracyM: reading.accuracyM,
            altitudeM: reading.altitudeM,
            timestamp: reading.timestamp,
          });
        }

        const elapsed = Date.now() - startedAt;
        if (elapsed >= profile.minMs && samples.length > 0) {
          if (!profile.settle) break;
          if (fresh) {
            settled = checkSettled(samples, threshold.current).settled;
            if (settled) break;
          }
        }

        const step = Math.floor(elapsed / PROGRESS_STEP_MS);
        if (step !== shownStep) {
          shownStep = step;
          setProgress({
            fraction: Math.min(1, elapsed / profile.maxMs),
            seconds: Math.floor(elapsed / 1000),
            settling: profile.settle && elapsed >= profile.minMs,
          });
        }

        await delay(POLL_MS);
      }

      setProgress(null);
      if (cancelled.current) return null;

      // Time ran out between two readings: judge what was collected.
      if (!settled) settled = checkSettled(samples, threshold.current).settled;

      // averageSamples keeps only the newest ten seconds, as checkSettled
      // does: a corner that took longer to settle drops its drifting start.
      const averaged = averageSamples(samples, {
        accuracyThresholdM: threshold.current,
      });
      if (!averaged) return null;

      return {
        settled,
        point: {
          id: createId(),
          role,
          latitude: averaged.latitude,
          longitude: averaged.longitude,
          originalLatitude: null,
          originalLongitude: null,
          altitudeM: averaged.altitudeM,
          accuracyM: averaged.accuracyM,
          spreadM: averaged.spreadM,
          sampleCount: averaged.sampleCount,
          edited: false,
          capturedAt: new Date().toISOString(),
        },
      };
    },
    [],
  );

  return { progress, capture, cancel };
}
