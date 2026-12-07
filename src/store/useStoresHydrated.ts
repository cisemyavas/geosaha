import { useEffect, useState } from 'react';

import { useAreasStore } from './useAreasStore';
import { useDraftStore } from './useDraftStore';
import { useSettingsStore } from './useSettingsStore';

const persistedStores = [useSettingsStore, useAreasStore, useDraftStore];

/**
 * True once every persisted store has read its value back from storage.
 * The root layout holds the splash screen until then.
 */
export function useStoresHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() =>
    persistedStores.every((store) => store.persist.hasHydrated()),
  );

  useEffect(() => {
    if (hydrated) return;

    const check = () => {
      if (persistedStores.every((store) => store.persist.hasHydrated())) {
        setHydrated(true);
      }
    };

    const unsubscribers = persistedStores.map((store) =>
      store.persist.onFinishHydration(check),
    );

    check();
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [hydrated]);

  return hydrated;
}
