import type { KvStoreMock } from '@/test-support/kvStoreMock';
import { makeArea, squarePoints } from '@/test-support/fixtures';

import { trackStorageKey } from '../keys';
import { saveTrack } from '../trackStorage';
import { useAreasStore } from '../useAreasStore';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

const kv = (
  jest.requireMock('expo-sqlite/kv-store') as { default: KvStoreMock }
).default;

const REGION = makeArea({
  id: 'region',
  parts: [
    { id: 'region-1', points: squarePoints(20, 'a'), side: 'L' },
    { id: 'region-2', points: squarePoints(20, 'b'), side: 'RL' },
  ],
});

describe('useAreasStore', () => {
  beforeEach(() => {
    kv.reset();
    useAreasStore.setState({ areas: [REGION, makeArea({ id: 'other' })] });
  });

  it('renames one area and stamps it as changed', () => {
    useAreasStore.getState().renameArea('region', 'Güney Bahçe');

    const [renamed, other] = useAreasStore.getState().areas;
    expect(renamed?.name).toBe('Güney Bahçe');
    expect(renamed?.updatedAt).not.toBe(REGION.updatedAt);
    expect(other?.name).toBe('other');
  });

  it('corrects a point in whichever part holds it', () => {
    useAreasStore.getState().movePoint('region', 'b2', 39.93, 32.87);

    const [region] = useAreasStore.getState().areas;
    const moved = region?.parts[1]?.points[1];
    expect(moved).toMatchObject({ id: 'b2', latitude: 39.93, edited: true });
    expect(region?.parts[0]).toEqual(REGION.parts[0]);
    // A correction moves a point, never the part's side.
    expect(region?.parts.map((part) => part.side)).toEqual(['L', 'RL']);
  });

  it('removes the areas together with their stored tracks', async () => {
    await saveTrack('region', [
      {
        latitude: 39.9251,
        longitude: 32.866,
        accuracyM: 4,
        recordedAt: '2026-12-03T09:15:00.000Z',
        segment: 0,
      },
    ]);

    useAreasStore.getState().removeAreas(['region']);
    // The track removal runs after the state change; let it land.
    await Promise.resolve();

    expect(useAreasStore.getState().areas.map((area) => area.id)).toEqual(['other']);
    expect(kv.values.has(trackStorageKey('region'))).toBe(false);
  });
});
