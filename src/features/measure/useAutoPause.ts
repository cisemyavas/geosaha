import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useDraftStore } from '@/store';

import { hapticWarning } from './haptics';

/** How long the card says the trail has a gap after the surveyor comes back. */
export const GAP_NOTICE_MS = 20_000;

/**
 * Pauses a free-mode walk while the app is in the background, and resumes it
 * on return. Returns true while the card should say that the time away was
 * not recorded.
 *
 * Only `background` counts. iOS also reports `inactive` for the notification
 * shade and Control Center, where the app is still on screen and location
 * keeps coming; pausing then stopped walks for nothing.
 *
 * The location subscription stops in the background, so the walk is paused
 * meanwhile: the time away is left out of the measuring time, and the trail
 * picks up in a new segment, drawn apart rather than joined by a straight line
 * across ground nobody recorded. A walk the surveyor paused themselves stays
 * paused.
 */
export function useAutoPause(enabled: boolean): boolean {
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    let pausedByApp = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const subscription = AppState.addEventListener('change', (next) => {
      const store = useDraftStore.getState();

      if (next === 'background') {
        if (store.draft?.phase !== 'measuring') return;
        store.pause();
        store.flush();
        pausedByApp = true;
        return;
      }

      if (next !== 'active' || !pausedByApp) return;
      pausedByApp = false;
      if (store.draft?.phase !== 'paused') return;

      store.resume();
      hapticWarning();
      setNotice(true);
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => setNotice(false), GAP_NOTICE_MS);
    });

    return () => {
      subscription.remove();
      if (timer !== null) clearTimeout(timer);
    };
  }, [enabled]);

  return enabled && notice;
}
