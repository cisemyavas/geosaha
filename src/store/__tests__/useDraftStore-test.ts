import { buildFreePolygon, partTrack } from '@/features/measure/freePolygon';
import { offsetByMeters, roundCoordinate } from '@/lib/geo/coordinates';
import {
  buildAreaCollection,
  buildExportPayload,
  validateAreaCollection,
} from '@/lib/geojson';
import { ANKARA, makePoint, squarePoints } from '@/test-support/fixtures';
import type { KvStoreMock } from '@/test-support/kvStoreMock';
import type { Draft, Point, Side } from '@/types/domain';

import { trackStorageKey } from '../keys';
import { saveDraftAsArea } from '../saveDraft';
import { loadTrack } from '../trackStorage';
import { useAreasStore } from '../useAreasStore';
import { areaFromDraft, useDraftStore } from '../useDraftStore';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

jest.mock('expo-crypto', () => {
  let counter = 0;
  return { randomUUID: () => `uuid-${++counter}` };
});

const kv = (
  jest.requireMock('expo-sqlite/kv-store') as { default: KvStoreMock }
).default;

const NAME = 'Kuzey Otopark Alanı';
/** Typed by the surveyor; letters are allowed. */
const AREA_ID = 'KO-6000';

function addTrackPoint(latitude: number, recordedAt = '2026-12-03T09:15:00.000Z') {
  useDraftStore.getState().addTrackPoint({
    latitude,
    longitude: 32.866,
    accuracyM: 4,
    recordedAt,
  });
}

function currentDraft(): Draft {
  const { draft } = useDraftStore.getState();
  if (!draft) throw new Error('expected a draft');
  return draft;
}

describe('useDraftStore', () => {
  beforeEach(() => {
    kv.reset();
    useDraftStore.setState({ draft: null });
    useAreasStore.setState({ areas: [] });
  });

  // Track points leave a batched write pending; draining it keeps the timer
  // from outliving the test run.
  afterEach(() => {
    useDraftStore.getState().flush();
  });

  it('starts a named draft in the ready phase with no start time or parts', () => {
    useDraftStore.getState().createDraft(NAME, AREA_ID, 'quad');

    const draft = currentDraft();
    expect(draft.name).toBe(NAME);
    expect(draft.externalId).toBe(AREA_ID);
    // The surveyor's ID never replaces the generated one used in routes.
    expect(draft.id).not.toBe(AREA_ID);
    expect(draft.phase).toBe('ready');
    expect(draft.startedAt).toBeNull();
    expect(draft.parts).toEqual([]);
    expect(draft.points).toEqual([]);
    expect(draft.side).toBeNull();
    expect(draft.track).toEqual([]);
  });

  it('writes a picked side to the phone at once', () => {
    useDraftStore.getState().createDraft(NAME, AREA_ID, 'quad');
    kv.setItem.mockClear();

    useDraftStore.getState().setSide('RL');

    expect(currentDraft().side).toBe('RL');
    expect(kv.setItem).toHaveBeenCalled();
  });

  it('keeps a point id and records the captured position when moved', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.addPoint(makePoint({ id: 'p1' }));

    useDraftStore.getState().movePoint('p1', 39.93, 32.87);

    const moved = currentDraft().points[0];
    expect(moved?.id).toBe('p1');
    expect(moved?.edited).toBe(true);
    expect(moved?.latitude).toBe(39.93);
    expect(moved?.originalLatitude).toBe(39.9251);
    expect(moved?.originalLongitude).toBe(32.866);
  });

  it('keeps the first captured position across repeated moves', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.addPoint(makePoint({ id: 'p1' }));

    useDraftStore.getState().movePoint('p1', 39.93, 32.87);
    useDraftStore.getState().movePoint('p1', 39.94, 32.88);

    const moved = currentDraft().points[0];
    expect(moved?.latitude).toBe(39.94);
    expect(moved?.originalLatitude).toBe(39.9251);
  });

  it('refines a point in place without calling it a correction', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'free');
    store.addPoint(makePoint({ id: 's1', role: 'start' }));
    store.addPoint(makePoint({ id: 'c1', sampleCount: 3 }));

    useDraftStore
      .getState()
      .updatePoint(makePoint({ id: 'c1', latitude: 39.93, sampleCount: 6 }));

    const [start, corner] = currentDraft().points;
    expect(start?.id).toBe('s1');
    expect(corner?.latitude).toBe(39.93);
    expect(corner?.sampleCount).toBe(6);
    expect(corner?.edited).toBe(false);
  });

  it('tags track points with the current segment and bumps it on resume', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'free');
    store.beginMeasuring();

    addTrackPoint(39.9251);
    useDraftStore.getState().pause();
    useDraftStore.getState().resume();
    addTrackPoint(39.9252);

    expect(currentDraft().track.map((p) => p.segment)).toEqual([0, 1]);
  });
});

describe('regions', () => {
  beforeEach(() => {
    kv.reset();
    useDraftStore.setState({ draft: null });
    useAreasStore.setState({ areas: [] });
  });

  afterEach(() => {
    useDraftStore.getState().flush();
  });

  /** Marks the corners and picks a side, unless `side` is null. */
  function measureArea(corners: readonly Point[], side: Side | null = 'L') {
    for (const corner of corners) useDraftStore.getState().addPoint(corner);
    useDraftStore.getState().setPhase('review');
    if (side) useDraftStore.getState().setSide(side);
  }

  it('keeps a finished area with its side and starts the next one on Alan Ekle', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.beginMeasuring();
    measureArea(squarePoints(30, 'a'), 'R');

    useDraftStore.getState().startNextPart();

    const draft = currentDraft();
    expect(draft.phase).toBe('measuring');
    expect(draft.points).toEqual([]);
    expect(draft.parts).toEqual([
      { id: `${draft.id}-1`, points: squarePoints(30, 'a'), side: 'R' },
    ]);
    // The next area is asked about on its own.
    expect(draft.side).toBeNull();
  });

  it('keeps nothing on Alan Ekle until a side is picked', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.beginMeasuring();
    measureArea(squarePoints(30, 'a'), null);

    useDraftStore.getState().startNextPart();

    const draft = currentDraft();
    expect(draft.phase).toBe('review');
    expect(draft.parts).toEqual([]);
    expect(draft.points).toHaveLength(4);
  });

  it('writes the finished area to the phone at once', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.beginMeasuring();
    measureArea(squarePoints(30, 'a'));
    kv.setItem.mockClear();

    useDraftStore.getState().startNextPart();

    expect(kv.setItem).toHaveBeenCalled();
  });

  it('adds nothing when there is no area to keep', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.beginMeasuring();

    useDraftStore.getState().startNextPart();

    expect(currentDraft().parts).toEqual([]);
  });

  it('goes back to the last area, side included, while the next one is empty', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.beginMeasuring();
    measureArea(squarePoints(30, 'a'), 'RL');
    useDraftStore.getState().startNextPart();

    useDraftStore.getState().reopenLastPart();

    const draft = currentDraft();
    expect(draft.phase).toBe('review');
    expect(draft.parts).toEqual([]);
    expect(draft.points.map((point) => point.id)).toEqual(['a1', 'a2', 'a3', 'a4']);
    expect(draft.side).toBe('RL');
  });

  it('never drops corners of the new area to go back', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.beginMeasuring();
    measureArea(squarePoints(30, 'a'));
    useDraftStore.getState().startNextPart();
    useDraftStore.getState().addPoint(makePoint({ id: 'b1' }));

    useDraftStore.getState().reopenLastPart();

    expect(currentDraft().parts).toHaveLength(1);
    expect(currentDraft().points.map((point) => point.id)).toEqual(['b1']);
  });

  it('saves two car parks as one record that exports as one file, a polygon each', async () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.beginMeasuring();
    measureArea(squarePoints(30, 'a'), 'L');
    useDraftStore.getState().startNextPart();
    // The second car park sits 80 m east of the first.
    measureArea(squarePoints(20, 'b', offsetByMeters(ANKARA, 80, 0)), 'RL');

    const area = await saveDraftAsArea();
    if (!area) throw new Error('expected an area');

    expect(useAreasStore.getState().areas).toHaveLength(1);
    expect(area.parts.map((part) => part.points.length)).toEqual([4, 4]);
    expect(area.parts.map((part) => part.side)).toEqual(['L', 'RL']);

    const build = buildAreaCollection(area);
    if (!build.ok) throw new Error('expected a writable area');
    const { collection } = build;
    expect(validateAreaCollection(collection)).toEqual([]);
    expect(collection.areaId).toBe(AREA_ID);
    expect(collection.features.map((feature) => feature.geometry.type)).toEqual([
      'Polygon',
      'Polygon',
    ]);
    expect(collection.features.map((feature) => feature.properties.side)).toEqual([
      'L',
      'RL',
    ]);
  });
});

describe('a free walk', () => {
  beforeEach(() => {
    kv.reset();
    useDraftStore.setState({ draft: null });
    useAreasStore.setState({ areas: [] });
  });

  afterEach(() => {
    useDraftStore.getState().flush();
  });

  const STARTED_MS = Date.parse('2026-12-04T09:00:00.000Z');

  /** Walks to each offset in turn, one reading a second. */
  function walk(offsets: readonly [number, number][], fromSecond: number) {
    offsets.forEach(([east, north], index) => {
      useDraftStore.getState().addTrackPoint({
        ...offsetByMeters(ANKARA, east, north),
        accuracyM: 4,
        recordedAt: new Date(STARTED_MS + (fromSecond + index) * 1000).toISOString(),
      });
    });
  }

  /** Two-metre steps from `from` to `to` along one axis, `to` included. */
  function leg(from: number, to: number, along: (step: number) => [number, number]) {
    const steps = Math.abs(to - from) / 2;
    return Array.from({ length: steps }, (_, index) =>
      along(from + Math.sign(to - from) * 2 * (index + 1)),
    );
  }

  it('keeps every reading of the walk on the phone and none of it in the file', async () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'free');
    store.addPoint(
      makePoint({ id: 's1', role: 'start', capturedAt: new Date(STARTED_MS).toISOString() }),
    );
    useDraftStore.getState().beginMeasuring();

    // A 30 × 20 m field, walked anticlockwise with a pause halfway.
    walk(leg(0, 30, (east) => [east, 0]), 1);
    walk(leg(0, 20, (north) => [30, north]), 16);
    useDraftStore.getState().pause();
    useDraftStore.getState().resume();
    walk(leg(30, 0, (east) => [east, 20]), 60);
    walk(leg(20, 2, (north) => [0, north]), 75);

    const draft = currentDraft();
    useDraftStore.getState().setPoints(
      buildFreePolygon({ marked: draft.points, track: draft.track, toleranceM: 1 }),
    );
    useDraftStore.getState().setPhase('review');
    useDraftStore.getState().setSide('R');
    const recorded = currentDraft().track;
    expect(recorded).toHaveLength(49);

    const area = await saveDraftAsArea();
    if (!area) throw new Error('expected an area');
    const saved = await loadTrack(area.id);

    // The walk stays on the phone, every reading of it, pause included.
    expect(saved).toEqual(
      recorded.map((reading) => ({
        ...reading,
        latitude: roundCoordinate(reading.latitude),
        longitude: roundCoordinate(reading.longitude),
      })),
    );
    expect(new Set(saved.map((reading) => reading.segment)).size).toBe(2);

    // The file carries the outline and its side, and nothing of the walk.
    const [file] = buildExportPayload([area]).files;
    if (!file) throw new Error('expected a file');
    expect(file.problems).toEqual([]);
    const parsed = JSON.parse(file.text) as {
      features: { properties: unknown; geometry: { type: string } }[];
    };
    expect(parsed.features).toHaveLength(1);
    expect(parsed.features[0]?.properties).toEqual({ side: 'R' });
    expect(parsed.features[0]?.geometry.type).toBe('Polygon');
    expect(file.text).not.toContain('2026-');
  });
  it('walks a region of two areas, each on its own trail, into one file', async () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'free');

    // First area: a 30 × 20 m field, walked from its own start.
    store.addPoint(
      makePoint({ id: 's1', role: 'start', capturedAt: new Date(STARTED_MS).toISOString() }),
    );
    useDraftStore.getState().beginMeasuring();
    walk(leg(0, 30, (east) => [east, 0]), 1);
    walk(leg(0, 20, (north) => [30, north]), 16);
    walk(leg(30, 0, (east) => [east, 20]), 26);
    walk(leg(20, 2, (north) => [0, north]), 41);
    let draft = currentDraft();
    useDraftStore.getState().setPoints(
      buildFreePolygon({
        marked: draft.points,
        track: partTrack(draft.track, draft.points[0] ?? null),
        toleranceM: 1,
      }),
    );
    useDraftStore.getState().setPhase('review');
    useDraftStore.getState().setSide('L');

    useDraftStore.getState().startNextPart();

    // Alan Ekle stops the walk: nothing is recorded on the way to the next
    // area, and its trail gets a segment of its own.
    draft = currentDraft();
    expect(draft.phase).toBe('ready');
    expect(draft.lastResumedAt).toBeNull();
    expect(draft.points).toEqual([]);
    expect(draft.side).toBeNull();
    expect(draft.parts.map((part) => part.side)).toEqual(['L']);
    const firstSegment = draft.track.at(-1)?.segment ?? -1;
    expect(draft.segment).toBe(firstSegment + 1);

    // Second area, 100 m east, from its own start.
    const secondStartMs = STARTED_MS + 300_000;
    useDraftStore.getState().addPoint(
      makePoint({
        id: 's2',
        role: 'start',
        ...offsetByMeters(ANKARA, 100, 0),
        capturedAt: new Date(secondStartMs).toISOString(),
      }),
    );
    useDraftStore.getState().beginMeasuring();
    walk(leg(100, 120, (east) => [east, 0]), 301);
    walk(leg(0, 20, (north) => [120, north]), 311);
    walk(leg(120, 100, (east) => [east, 20]), 321);
    walk(leg(20, 2, (north) => [100, north]), 331);

    // Only the second area's readings count towards it.
    draft = currentDraft();
    const second = partTrack(draft.track, draft.points[0] ?? null);
    expect(second.length).toBeGreaterThan(0);
    expect(second.every((reading) => reading.segment === draft.segment)).toBe(true);
    expect(draft.track.length).toBeGreaterThan(second.length);

    useDraftStore.getState().setPoints(
      buildFreePolygon({ marked: draft.points, track: second, toleranceM: 1 }),
    );
    useDraftStore.getState().setPhase('review');
    useDraftStore.getState().setSide('RL');

    const area = await saveDraftAsArea();
    if (!area) throw new Error('expected an area');
    expect(area.mode).toBe('free');
    expect(area.parts.map((part) => part.side)).toEqual(['L', 'RL']);

    // One file, one Polygon per area, each with its side; neither outline
    // reaches the other area.
    const [file] = buildExportPayload([area]).files;
    if (!file) throw new Error('expected a file');
    expect(file.problems).toEqual([]);
    const parsed = JSON.parse(file.text) as {
      areaId: unknown;
      features: { properties: unknown; geometry: { coordinates: number[][][] } }[];
    };
    expect(parsed.areaId).toBe('KO-6000');
    expect(parsed.features.map((feature) => feature.properties)).toEqual([
      { side: 'L' },
      { side: 'RL' },
    ]);
    const splitLongitude = offsetByMeters(ANKARA, 60, 0).longitude;
    const [first, last] = parsed.features.map(
      (feature) => feature.geometry.coordinates[0] ?? [],
    );
    expect(first?.every(([lng]) => (lng ?? 0) < splitLongitude)).toBe(true);
    expect(last?.every(([lng]) => (lng ?? 0) > splitLongitude)).toBe(true);
  });

  it('goes back to the closed area when Alan Ekle is undone before Başlat', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'free');
    store.addPoint(makePoint({ id: 's1', role: 'start' }));
    useDraftStore.getState().beginMeasuring();
    useDraftStore.getState().setPoints(squarePoints(30, 'a'));
    useDraftStore.getState().setPhase('review');
    useDraftStore.getState().setSide('R');
    useDraftStore.getState().startNextPart();

    useDraftStore.getState().reopenLastPart();

    const draft = currentDraft();
    expect(draft.phase).toBe('review');
    expect(draft.parts).toEqual([]);
    expect(draft.points).toEqual(squarePoints(30, 'a'));
    expect(draft.side).toBe('R');
  });
});

describe('areaFromDraft', () => {
  beforeEach(() => {
    useDraftStore.setState({ draft: null });
  });

  afterEach(() => {
    useDraftStore.getState().flush();
  });

  it('puts the measured points in a single part, with their side', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.addPoint(makePoint({ id: 'p1' }));
    store.addPoint(makePoint({ id: 'p2' }));
    store.setSide('R');

    const draft = currentDraft();
    const area = areaFromDraft(draft, '2026-12-03T09:23:05.000Z');

    expect(area.name).toBe(NAME);
    expect(area.parts).toEqual([
      { id: `${draft.id}-1`, points: draft.points, side: 'R' },
    ]);
    expect(area.finishedAt).toBe('2026-12-03T09:23:05.000Z');
  });

  it('keeps the surveyor’s area ID', () => {
    useDraftStore.getState().createDraft(NAME, AREA_ID, 'free');

    const area = areaFromDraft(currentDraft(), '2026-12-03T09:23:05.000Z');

    expect(area.externalId).toBe(AREA_ID);
  });

  it('adds the points being measured after the finished parts', () => {
    useDraftStore.getState().createDraft(NAME, AREA_ID, 'quad');
    const draft: Draft = {
      ...currentDraft(),
      parts: [{ id: 'earlier', points: [makePoint({ id: 'a1' })], side: 'L' }],
      points: [makePoint({ id: 'b1' })],
      side: 'R',
    };

    const area = areaFromDraft(draft, '2026-12-03T09:23:05.000Z');

    expect(area.parts.map((part) => part.id)).toEqual(['earlier', `${draft.id}-2`]);
    expect(area.parts.map((part) => part.side)).toEqual(['L', 'R']);
  });

  it('records how many track readings were taken, without the readings', () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'free');
    store.beginMeasuring();
    addTrackPoint(39.9251);
    addTrackPoint(39.9252);

    const area = areaFromDraft(currentDraft(), '2026-12-03T09:23:05.000Z');

    expect(area.trackPointCount).toBe(2);
    expect(area).not.toHaveProperty('track');
  });

  it('stores no totals, only what cannot be recomputed', () => {
    useDraftStore.getState().createDraft(NAME, AREA_ID, 'quad');
    const area = areaFromDraft(currentDraft(), '2026-12-03T09:23:05.000Z');

    for (const key of ['areaM2', 'perimeterM', 'avgAccuracyM', 'trackLengthM', 'info']) {
      expect(area).not.toHaveProperty(key);
    }
  });
});

describe('saveDraftAsArea', () => {
  beforeEach(() => {
    kv.reset();
    useDraftStore.setState({ draft: null });
    useAreasStore.setState({ areas: [] });
  });

  afterEach(() => {
    useDraftStore.getState().flush();
  });

  it('moves the measurement into the areas store and frees the draft', async () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.beginMeasuring();
    store.addPoint(makePoint({ id: 'p1' }));
    store.setSide('L');

    const area = await saveDraftAsArea();

    expect(area).not.toBeNull();
    expect(useAreasStore.getState().areas.map((entry) => entry.id)).toEqual([
      area?.id,
    ]);
    expect(useAreasStore.getState().areas[0]?.externalId).toBe(AREA_ID);
    expect(useDraftStore.getState().draft).toBeNull();
  });

  it('writes the walked track to the area’s own key', async () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'free');
    store.beginMeasuring();
    store.addPoint(makePoint({ id: 's1', role: 'start' }));
    store.setSide('RL');
    addTrackPoint(39.9251, '2026-12-03T09:15:00.000Z');
    addTrackPoint(39.9252, '2026-12-03T09:15:01.000Z');

    const area = await saveDraftAsArea();
    if (!area) throw new Error('expected an area');

    expect(kv.values.has(trackStorageKey(area.id))).toBe(true);
    const track = await loadTrack(area.id);
    expect(track.map((p) => p.latitude)).toEqual([39.9251, 39.9252]);
    expect(area.trackPointCount).toBe(2);
  });

  it('writes no track key when nothing was walked', async () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.addPoint(makePoint({ id: 'p1' }));
    store.setSide('L');

    const area = await saveDraftAsArea();

    expect(area).not.toBeNull();
    expect(kv.values.has(trackStorageKey(area?.id ?? ''))).toBe(false);
  });

  it('saves nothing until the side is picked', async () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'quad');
    store.addPoint(makePoint({ id: 'p1' }));

    await expect(saveDraftAsArea()).resolves.toBeNull();

    expect(useAreasStore.getState().areas).toEqual([]);
    expect(useDraftStore.getState().draft?.points).toHaveLength(1);
  });

  it('keeps the draft when the track cannot be written', async () => {
    const store = useDraftStore.getState();
    store.createDraft(NAME, AREA_ID, 'free');
    store.beginMeasuring();
    store.setSide('L');
    addTrackPoint(39.9251);
    kv.setItem.mockRejectedValueOnce(new Error('disk full'));

    await expect(saveDraftAsArea()).rejects.toThrow('disk full');

    expect(useDraftStore.getState().draft?.track).toHaveLength(1);
    expect(useAreasStore.getState().areas).toEqual([]);
  });

  it('returns null when there is no draft to save', async () => {
    await expect(saveDraftAsArea()).resolves.toBeNull();
    expect(useAreasStore.getState().areas).toHaveLength(0);
  });
});
