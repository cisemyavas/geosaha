import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { MapType, Settings } from '@/types/domain';

import { STORAGE_KEYS } from './keys';
import { immediateStorage } from './storage';

export const DEFAULT_SETTINGS: Settings = {
  mapType: 'hybrid',
};

/**
 * Version 1 also held the surveyor name, theme, measuring thresholds and the
 * onboarding flag. Version 2 drops all of them with the settings screen.
 */
const SETTINGS_VERSION = 2;

const MAP_TYPES: readonly MapType[] = ['hybrid', 'satellite', 'standard'];

function isMapType(value: unknown): value is MapType {
  return MAP_TYPES.some((mapType) => mapType === value);
}

/**
 * Keeps only what the current version knows, from whatever was stored.
 *
 * Anything else is dropped rather than carried along, so a threshold left at
 * 5 m on a phone before the settings screen was removed cannot linger in
 * storage. The map type survives, because it is still the user's choice.
 */
export function sanitizeSettings(stored: unknown): Settings {
  const mapType =
    typeof stored === 'object' && stored !== null && 'mapType' in stored
      ? stored.mapType
      : undefined;

  return {
    mapType: isMapType(mapType) ? mapType : DEFAULT_SETTINGS.mapType,
  };
}

/** The `settings` field of a stored record, whatever shape the record has. */
function storedSettingsOf(persisted: unknown): unknown {
  return typeof persisted === 'object' &&
    persisted !== null &&
    'settings' in persisted
    ? persisted.settings
    : undefined;
}

type SettingsState = {
  settings: Settings;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
};

type PersistedSettings = Pick<SettingsState, 'settings'>;

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,

      setSetting: (key, value) =>
        set((state) => ({ settings: { ...state.settings, [key]: value } })),
    }),
    {
      name: STORAGE_KEYS.settings,
      version: SETTINGS_VERSION,
      storage: createJSONStorage<PersistedSettings>(() => immediateStorage),
      partialize: (state): PersistedSettings => ({ settings: state.settings }),
      // Returning from here is what makes the middleware write the cleaned
      // record back, so the dropped version 1 fields leave storage too.
      migrate: (persisted): PersistedSettings => ({
        settings: sanitizeSettings(storedSettingsOf(persisted)),
      }),
      merge: (persisted, current) => ({
        ...current,
        settings: sanitizeSettings(storedSettingsOf(persisted)),
      }),
    },
  ),
);
