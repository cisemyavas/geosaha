import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import type { LatLng } from '@/lib/geo';

import { MOCK_FALLBACK_ORIGIN, mockFix } from './mockWalk';
import { createLocationSession, type LocationSession } from './session';

export type LiveFix = {
  latitude: number;
  longitude: number;
  /** Radius of uncertainty in metres; null when the OS omits it. */
  accuracyM: number | null;
  altitudeM: number | null;
  /** Epoch milliseconds. */
  timestamp: number;
};

export type LocationStatus =
  | 'checking'
  | 'denied'
  | 'servicesOff'
  | 'coarseOnly'
  /** The receiver would not start; the surveyor can try again. */
  | 'unavailable'
  | 'ready';

/**
 * Waiting for the first fix: `slow` once it has taken longer than
 * `SLOW_FIX_MS`, which is when the surveyor is told why.
 */
export type FixWait = 'searching' | 'slow';

/**
 * A first fix normally arrives within seconds. Past this, the phone is
 * probably indoors, under trees, or without the internet help that speeds up
 * the first fix.
 */
export const SLOW_FIX_MS = 20_000;

/**
 * How often switched-off location is checked again, so turning it on from
 * the quick settings is noticed without a tap: pulling that shade down does
 * not take the app to the background.
 */
export const SERVICES_POLL_MS = 2_000;

export type LiveLocation = {
  status: LocationStatus;
  fix: LiveFix | null;
  /**
   * Where the phone was last seen before this session. Only frames the map
   * while the first fix is awaited; nothing is ever measured from it.
   */
  approximate: LatLng | null;
  /** True once a first fix has arrived. */
  hasFix: boolean;
  /** Null once there is a fix, or while location is blocked. */
  waiting: FixWait | null;
  /** Re-asks for permission, or re-checks after the user visits Settings. */
  retry: () => void;
  /** True while the permission prompt can still be shown. */
  canAskAgain: boolean;
};

export type UseLiveLocationOptions = {
  /**
   * Developer fake-location mode: replaces the receiver with a synthetic walk
   * so free mode can be tested indoors.
   */
  mock?: boolean;
};

/**
 * The app's single location subscription, at roughly one fix per second.
 *
 * Mounted once at the root and shared through context, because running several
 * watchers drains the battery with no benefit. The subscription stops while the
 * app is backgrounded, as the spec requires.
 */
export function useLiveLocation({
  mock = false,
}: UseLiveLocationOptions = {}): LiveLocation {
  const [status, setStatus] = useState<LocationStatus>('checking');
  const [fix, setFix] = useState<LiveFix | null>(null);
  const [approximate, setApproximate] = useState<LatLng | null>(null);
  const [canAskAgain, setCanAskAgain] = useState(true);
  const session = useRef<LocationSession | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Where the synthetic walk starts: the last real fix if there was one, so
  // the fake route appears on the imagery the tester is looking at.
  const lastRealFix = useRef<LiveFix | null>(null);

  const retry = useCallback(() => {
    if (mock) setAttempt((value) => value + 1);
    else session.current?.retry();
  }, [mock]);

  useEffect(() => {
    if (!mock) return;

    const origin = lastRealFix.current ?? MOCK_FALLBACK_ORIGIN;
    const startedAt = Date.now();

    const tick = () => {
      const now = Date.now();
      setStatus('ready');
      setFix(mockFix(origin, now - startedAt, now));
    };

    // The first reading comes from a timer too, so no state is set in the
    // effect body — the fake receiver is an external system like the real one.
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);

    return () => {
      clearTimeout(first);
      clearInterval(id);
      // Never leave a synthetic fix behind to be mistaken for a real one.
      setFix(null);
      setStatus('checking');
    };
  }, [mock, attempt]);

  useEffect(() => {
    if (mock) return;

    const current = createLocationSession(Location, Platform.OS, {
      onStatus: setStatus,
      onCanAskAgain: setCanAskAgain,
      onFix: (next) => {
        if (next) lastRealFix.current = next;
        setFix(next);
      },
      onApproximate: setApproximate,
    });
    session.current = current;
    current.start();

    // Only a real trip to the background stops it. iOS reports `inactive`
    // for the notification shade and Control Center too, while the app is
    // still on screen and the receiver keeps delivering. Android reports a
    // system dialog as `background`; the session copes with that.
    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') current.resume();
      else if (next === 'background') current.stop();
    });

    return () => {
      appStateSub.remove();
      current.dispose();
      session.current = null;
      setFix(null);
    };
  }, [mock]);

  useEffect(() => {
    if (mock || status !== 'servicesOff') return;
    const id = setInterval(() => session.current?.resume(), SERVICES_POLL_MS);
    return () => clearInterval(id);
  }, [mock, status]);

  // Counted here, in the one subscription the whole app shares, so moving
  // from the map to the measuring screen does not restart the clock.
  const awaitingFix = status === 'ready' && fix === null;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!awaitingFix) return;
    const timer = setTimeout(() => setSlow(true), SLOW_FIX_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [awaitingFix]);

  const waiting: FixWait | null =
    status === 'checking' ? 'searching' : awaitingFix ? (slow ? 'slow' : 'searching') : null;

  return {
    status,
    fix,
    approximate,
    hasFix: fix !== null,
    waiting,
    retry,
    canAskAgain,
  };
}
