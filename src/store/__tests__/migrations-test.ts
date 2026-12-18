import type { KvStoreMock } from '@/test-support/kvStoreMock';
import { makePoint } from '@/test-support/fixtures';

import { STORAGE_KEYS } from '../keys';
import {
  backUpOnce,
  migrateAreasFromV1,
  migrateAreasFromV2,
  migrateDraftFromV1,
  migrateDraftFromV2,
} from '../migrations';
import { useAreasStore } from '../useAreasStore';
import { useDraftStore } from '../useDraftStore';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

const kv = (
  jest.requireMock('expo-sqlite/kv-store') as { default: KvStoreMock }
).default;

const POINTS = [
  makePoint({ id: 'p1', latitude: 39.925101, longitude: 32.866012 }),
  makePoint({ id: 'p2', latitude: 39.925134, longitude: 32.867201 }),
  makePoint({ id: 'p3', latitude: 39.925902, longitude: 32.867188 }),
];

/** An area as the build before the 2026-12-04 redesign saved it. */
function areaV1(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    info: {
      name: 'Kuzey Otopark',
      description: 'Kapı yanındaki çim',
      province: 'Ankara',
      district: 'Çankaya',
      neighborhood: 'Üniversiteler',
      surveyorName: 'Ahmet',
    },
    mode: 'free',
    points: POINTS,
    areaM2: 8559.9,
    perimeterM: 371,
    avgAccuracyM: 3.1,
    trackLengthM: 402.5,
    activeDurationSec: 540,
    startedAt: '2026-12-03T09:14:05.000Z',
    finishedAt: '2026-12-03T09:23:05.000Z',
    createdAt: '2026-12-03T09:23:05.000Z',
    updatedAt: '2026-12-03T10:00:00.000Z',
    ...overrides,
  };
}

function draftV1(overrides: Record<string, unknown> = {}) {
  return {
    id: 'draft-1',
    info: {
      name: 'Yarım kalan',
      description: null,
      province: null,
      district: null,
      neighborhood: null,
      surveyorName: '',
    },
    mode: 'free',
    phase: 'paused',
    points: [POINTS[0]],
    track: [
      {
        latitude: 39.9251,
        longitude: 32.866,
        accuracyM: 4,
        recordedAt: '2026-12-03T09:15:00.000Z',
        segment: 0,
      },
    ],
    segment: 1,
    startedAt: '2026-12-03T09:14:05.000Z',
    activeDurationSec: 75,
    lastResumedAt: null,
    createdAt: '2026-12-03T09:14:00.000Z',
    updatedAt: '2026-12-03T09:16:00.000Z',
    ...overrides,
  };
}

/** An area as version 2 saved it, before areas had the surveyor's ID. */
function areaV2(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    name: 'Kuzey Otopark',
    mode: 'quad',
    parts: [{ id: `${id}-1`, points: POINTS }],
    trackPointCount: 0,
    activeDurationSec: 540,
    startedAt: '2026-12-03T09:14:05.000Z',
    finishedAt: '2026-12-03T09:23:05.000Z',
    createdAt: '2026-12-03T09:23:05.000Z',
    updatedAt: '2026-12-03T10:00:00.000Z',
    ...overrides,
  };
}

function draftV2(overrides: Record<string, unknown> = {}) {
  return {
    id: 'draft-1',
    name: 'Yarım kalan',
    mode: 'quad',
    phase: 'measuring',
    parts: [{ id: 'draft-1-1', points: POINTS }],
    points: [POINTS[0]],
    track: [],
    segment: 0,
    startedAt: '2026-12-03T09:14:05.000Z',
    activeDurationSec: 75,
    lastResumedAt: null,
    createdAt: '2026-12-03T09:14:00.000Z',
    updatedAt: '2026-12-03T09:16:00.000Z',
    ...overrides,
  };
}

function stored(key: string): unknown {
  const raw = kv.values.get(key);
  return raw === undefined ? undefined : JSON.parse(raw);
}

describe('migrateAreasFromV1', () => {
  it('keeps the name, the points and the times, in a single part', () => {
    const { areas } = migrateAreasFromV1({ areas: [areaV1('a1')] });

    expect(areas).toEqual([
      {
        id: 'a1',
        externalId: null,
        name: 'Kuzey Otopark',
        mode: 'free',
        parts: [{ id: 'a1-1', points: POINTS }],
        trackPointCount: 0,
        activeDurationSec: 540,
        startedAt: '2026-12-03T09:14:05.000Z',
        finishedAt: '2026-12-03T09:23:05.000Z',
        createdAt: '2026-12-03T09:23:05.000Z',
        updatedAt: '2026-12-03T10:00:00.000Z',
      },
    ]);
  });

  it('keeps every record, in order', () => {
    const { areas } = migrateAreasFromV1({
      areas: [areaV1('a1'), areaV1('a2', { mode: 'quad' }), areaV1('a3')],
    });
    expect(areas.map((area) => [area.id, area.mode])).toEqual([
      ['a1', 'free'],
      ['a2', 'quad'],
      ['a3', 'free'],
    ]);
  });

  it('leaves out an entry that has no id rather than failing', () => {
    const { areas } = migrateAreasFromV1({
      areas: [areaV1('a1'), null, 'text', { info: { name: 'id yok' } }],
    });
    expect(areas.map((area) => area.id)).toEqual(['a1']);
  });

  it('gives a record without points no parts', () => {
    const { areas } = migrateAreasFromV1({ areas: [areaV1('a1', { points: [] })] });
    expect(areas[0]?.parts).toEqual([]);
  });

  it('fills a missing name with an empty one', () => {
    const { areas } = migrateAreasFromV1({ areas: [areaV1('a1', { info: null })] });
    expect(areas[0]?.name).toBe('');
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a list', []],
    ['areas that are not a list', { areas: 'a1' }],
  ])('reads %s as no areas', (_name, persisted) => {
    expect(migrateAreasFromV1(persisted)).toEqual({ areas: [] });
  });
});

describe('migrateDraftFromV1', () => {
  it('keeps an unfinished measurement with its points and track', () => {
    const { draft } = migrateDraftFromV1({ draft: draftV1() });

    expect(draft).toEqual({
      id: 'draft-1',
      externalId: null,
      name: 'Yarım kalan',
      mode: 'free',
      phase: 'paused',
      parts: [],
      points: [POINTS[0]],
      track: draftV1().track,
      segment: 1,
      startedAt: '2026-12-03T09:14:05.000Z',
      activeDurationSec: 75,
      lastResumedAt: null,
      createdAt: '2026-12-03T09:14:00.000Z',
      updatedAt: '2026-12-03T09:16:00.000Z',
    });
  });

  it('keeps an empty draft slot empty', () => {
    expect(migrateDraftFromV1({ draft: null })).toEqual({ draft: null });
    expect(migrateDraftFromV1(undefined)).toEqual({ draft: null });
  });

  it('starts an unknown phase over as ready', () => {
    const { draft } = migrateDraftFromV1({ draft: draftV1({ phase: 'flying' }) });
    expect(draft?.phase).toBe('ready');
  });
});

describe('migrateAreasFromV2', () => {
  it('gives areas saved before IDs an empty ID and changes nothing else', () => {
    const { areas } = migrateAreasFromV2({ areas: [areaV2('a1'), areaV2('a2')] });

    expect(areas).toEqual([
      { ...areaV2('a1'), externalId: null },
      { ...areaV2('a2'), externalId: null },
    ]);
  });

  it('keeps an ID that is already there', () => {
    // An older build reopening version 3 data writes it back as version 2.
    const { areas } = migrateAreasFromV2({
      areas: [areaV2('a1', { externalId: '6000' })],
    });
    expect(areas[0]?.externalId).toBe('6000');
  });

  it('gives the same result when run twice', () => {
    const once = migrateAreasFromV2({ areas: [areaV2('a1', { externalId: 'B-12' })] });
    expect(migrateAreasFromV2(once)).toEqual(once);
  });

  it('replaces an ID that is not text with an empty one', () => {
    const { areas } = migrateAreasFromV2({
      areas: [areaV2('a1', { externalId: 6000 })],
    });
    expect(areas[0]?.externalId).toBeNull();
  });

  it('leaves out an entry that has no id rather than failing', () => {
    const { areas } = migrateAreasFromV2({
      areas: [areaV2('a1'), null, 'text', { name: 'id yok' }],
    });
    expect(areas.map((area) => area.id)).toEqual(['a1']);
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['areas that are not a list', { areas: 'a1' }],
  ])('reads %s as no areas', (_name, persisted) => {
    expect(migrateAreasFromV2(persisted)).toEqual({ areas: [] });
  });
});

describe('migrateDraftFromV2', () => {
  it('keeps the unfinished measurement and gives it an empty ID', () => {
    expect(migrateDraftFromV2({ draft: draftV2() })).toEqual({
      draft: { ...draftV2(), externalId: null },
    });
  });

  it('keeps an ID that is already there', () => {
    const { draft } = migrateDraftFromV2({ draft: draftV2({ externalId: '6000' }) });
    expect(draft?.externalId).toBe('6000');
  });

  it('keeps an empty draft slot empty', () => {
    expect(migrateDraftFromV2({ draft: null })).toEqual({ draft: null });
    expect(migrateDraftFromV2(undefined)).toEqual({ draft: null });
    expect(migrateDraftFromV2({ draft: { name: 'id yok' } })).toEqual({ draft: null });
  });
});

describe('backUpOnce', () => {
  beforeEach(() => kv.reset());

  it('writes the record in the form the store uses', async () => {
    await backUpOnce('backup', { areas: [1] }, 1);
    expect(stored('backup')).toEqual({ state: { areas: [1] }, version: 1 });
  });

  it('never replaces an existing backup', async () => {
    await backUpOnce('backup', { areas: ['original'] }, 1);
    await backUpOnce('backup', { areas: ['later'] }, 1);
    expect(stored('backup')).toEqual({ state: { areas: ['original'] }, version: 1 });
  });

  it('swallows a failed write', async () => {
    kv.setItem.mockRejectedValueOnce(new Error('disk full'));
    await expect(backUpOnce('backup', {}, 1)).resolves.toBeUndefined();
  });
});

describe('upgrading stored records on launch', () => {
  beforeEach(() => {
    kv.reset();
    useAreasStore.setState({ areas: [] });
    useDraftStore.setState({ draft: null });
  });

  afterEach(() => {
    useDraftStore.getState().flush();
  });

  it('opens version 1 areas and writes them back as version 3', async () => {
    const original = JSON.stringify({
      state: { areas: [areaV1('a1'), areaV1('a2')] },
      version: 1,
    });
    kv.values.set(STORAGE_KEYS.areas, original);

    await useAreasStore.persist.rehydrate();

    expect(useAreasStore.getState().areas.map((area) => area.name)).toEqual([
      'Kuzey Otopark',
      'Kuzey Otopark',
    ]);
    expect(stored(STORAGE_KEYS.areas)).toMatchObject({ version: 3 });
    expect(useAreasStore.getState().areas.map((area) => area.externalId)).toEqual([
      null,
      null,
    ]);
    expect(JSON.stringify(stored(STORAGE_KEYS.areas))).not.toContain('Çankaya');
  });

  it('keeps the version 1 areas untouched under the backup key', async () => {
    const original = JSON.stringify({
      state: { areas: [areaV1('a1')] },
      version: 1,
    });
    kv.values.set(STORAGE_KEYS.areas, original);

    await useAreasStore.persist.rehydrate();

    expect(stored(STORAGE_KEYS.areasBackupV1)).toEqual(JSON.parse(original));
  });

  it('finishes hydrating even when the backup cannot be written', async () => {
    kv.values.set(
      STORAGE_KEYS.areas,
      JSON.stringify({ state: { areas: [areaV1('a1')] }, version: 1 }),
    );
    // The backup's write is the first write of the upgrade.
    kv.setItem.mockRejectedValueOnce(new Error('disk full'));

    await useAreasStore.persist.rehydrate();

    expect(useAreasStore.persist.hasHydrated()).toBe(true);
    expect(useAreasStore.getState().areas).toHaveLength(1);
  });

  it('opens version 2 areas and writes them back as version 3', async () => {
    kv.values.set(
      STORAGE_KEYS.areas,
      JSON.stringify({ state: { areas: [areaV2('a1')] }, version: 2 }),
    );

    await useAreasStore.persist.rehydrate();

    expect(useAreasStore.getState().areas).toEqual([
      { ...areaV2('a1'), externalId: null },
    ]);
    expect(stored(STORAGE_KEYS.areas)).toMatchObject({ version: 3 });
    expect(kv.values.has(STORAGE_KEYS.areasBackupV1)).toBe(false);
  });

  it('leaves version 3 areas as they are', async () => {
    const current = {
      state: { areas: [{ ...areaV2('a1'), externalId: '6000' }] },
      version: 3,
    };
    kv.values.set(STORAGE_KEYS.areas, JSON.stringify(current));

    await useAreasStore.persist.rehydrate();

    expect(useAreasStore.getState().areas).toEqual(current.state.areas);
    expect(kv.values.has(STORAGE_KEYS.areasBackupV1)).toBe(false);
  });

  it('upgrades an unfinished version 1 draft so it can be resumed', async () => {
    kv.values.set(
      STORAGE_KEYS.draft,
      JSON.stringify({ state: { draft: draftV1() }, version: 1 }),
    );

    await useDraftStore.persist.rehydrate();

    const { draft } = useDraftStore.getState();
    expect(draft?.name).toBe('Yarım kalan');
    expect(draft?.parts).toEqual([]);
    expect(draft?.track).toHaveLength(1);
    expect(stored(STORAGE_KEYS.draftBackupV1)).toMatchObject({ version: 1 });
  });

  it('upgrades an unfinished version 2 draft so it can be resumed', async () => {
    kv.values.set(
      STORAGE_KEYS.draft,
      JSON.stringify({ state: { draft: draftV2() }, version: 2 }),
    );

    await useDraftStore.persist.rehydrate();

    expect(useDraftStore.getState().draft).toEqual({ ...draftV2(), externalId: null });
    // The draft store batches its writes; the upgraded copy is the next one.
    useDraftStore.getState().flush();
    expect(stored(STORAGE_KEYS.draft)).toMatchObject({ version: 3 });
    expect(kv.values.has(STORAGE_KEYS.draftBackupV1)).toBe(false);
  });
});
