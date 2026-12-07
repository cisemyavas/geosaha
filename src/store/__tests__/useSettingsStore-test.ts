import type { KvStoreMock } from '@/test-support/kvStoreMock';

import { STORAGE_KEYS } from '../keys';
import {
  DEFAULT_SETTINGS,
  sanitizeSettings,
  useSettingsStore,
} from '../useSettingsStore';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

const kv = (
  jest.requireMock('expo-sqlite/kv-store') as { default: KvStoreMock }
).default;

/** A record as the build with the settings screen wrote it. */
function versionOneRecord(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    state: {
      settings: {
        surveyorName: 'Çisem',
        areaUnit: 'donum',
        accuracyThresholdM: 5,
        cornerSampleCount: 10,
        pinSampleCount: 1,
        closureRadiusM: 15,
        simplifyToleranceM: 2,
        mapType: 'satellite',
        showSavedAreasOnMap: false,
        theme: 'dark',
        onboardingCompleted: true,
        mockLocationEnabled: true,
        ...overrides,
      },
    },
    version: 1,
  });
}

function storedRecord(): unknown {
  const raw = kv.values.get(STORAGE_KEYS.settings);
  return raw === undefined ? undefined : JSON.parse(raw);
}

describe('sanitizeSettings', () => {
  it('keeps a valid map type', () => {
    expect(sanitizeSettings({ mapType: 'standard' })).toEqual({
      mapType: 'standard',
    });
  });

  it('drops every key the current version does not know', () => {
    expect(
      sanitizeSettings({ mapType: 'hybrid', accuracyThresholdM: 5, theme: 'dark' }),
    ).toEqual({ mapType: 'hybrid' });
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a string', 'hybrid'],
    ['an unknown map type', { mapType: 'terrain' }],
    ['a map type of the wrong type', { mapType: 2 }],
  ])('falls back to the default for %s', (_name, stored) => {
    expect(sanitizeSettings(stored)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('useSettingsStore', () => {
  beforeEach(() => {
    kv.reset();
    useSettingsStore.setState({ settings: DEFAULT_SETTINGS });
  });

  it('upgrades a version 1 record to the map type alone', async () => {
    kv.values.set(STORAGE_KEYS.settings, versionOneRecord());

    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().settings).toEqual({ mapType: 'satellite' });
  });

  it('writes the cleaned record back, so the old thresholds leave storage', async () => {
    kv.values.set(STORAGE_KEYS.settings, versionOneRecord());

    await useSettingsStore.persist.rehydrate();

    expect(storedRecord()).toEqual({
      state: { settings: { mapType: 'satellite' } },
      version: 2,
    });
  });

  it('falls back to the default map type when the stored one is invalid', async () => {
    kv.values.set(
      STORAGE_KEYS.settings,
      versionOneRecord({ mapType: 'terrain' }),
    );

    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('starts from the defaults on a first launch', async () => {
    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('persists a map type change', async () => {
    await useSettingsStore.persist.rehydrate();

    useSettingsStore.getState().setSetting('mapType', 'standard');
    // The write is asynchronous; let it land.
    await Promise.resolve();

    expect(storedRecord()).toEqual({
      state: { settings: { mapType: 'standard' } },
      version: 2,
    });
  });
});
