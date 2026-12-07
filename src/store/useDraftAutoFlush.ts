import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useDraftStore } from './useDraftStore';

/**
 * Writes batched track points out when the app leaves the foreground, so a
 * measurement interrupted by a phone call or a swipe-away loses at most the
 * points recorded since the last batch. Mounted once, from the root layout.
 */
export function useDraftAutoFlush(): void {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status !== 'active') {
        useDraftStore.getState().flush();
      }
    });
    return () => subscription.remove();
  }, []);
}
