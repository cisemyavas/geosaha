import type { KvStoreMock } from '@/test-support/kvStoreMock';
import type { TrackPoint } from '@/types/domain';

import { trackStorageKey } from '../keys';
import {
  decodeTrack,
  encodeTrack,
  loadTrack,
  removeTracks,
  saveTrack,
} from '../trackStorage';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

const kv = (
  jest.requireMock('expo-sqlite/kv-store') as { default: KvStoreMock }
).default;

const TRACK: TrackPoint[] = [
  {
    latitude: 39.9251012,
    longitude: 32.8660123,
    accuracyM: 4.2,
    recordedAt: '2026-12-03T09:15:00.000Z',
    segment: 0,
  },
  {
    latitude: 39.9251345,
    longitude: 32.8660456,
    accuracyM: null,
    recordedAt: '2026-12-03T09:15:01.250Z',
    segment: 0,
  },
  {
    latitude: 39.9252,
    longitude: 32.8661,
    accuracyM: 3,
    recordedAt: '2026-12-03T09:17:30.000Z',
    segment: 1,
  },
];

describe('encodeTrack and decodeTrack', () => {
  it('round-trips a track', () => {
    expect(decodeTrack(encodeTrack(TRACK))).toEqual(TRACK);
  });

  it('survives a trip through JSON, as storage makes it', () => {
    const stored: unknown = JSON.parse(JSON.stringify(encodeTrack(TRACK)));
    expect(decodeTrack(stored)).toEqual(TRACK);
  });

  it('stores times as offsets from the first reading', () => {
    const stored = encodeTrack(TRACK);
    expect(stored.firstRecordedAt).toBe('2026-12-03T09:15:00.000Z');
    expect(stored.readings.map((reading) => reading[3])).toEqual([
      0, 1250, 150_000,
    ]);
  });

  it('keeps 7 decimals of a coordinate and 1 of an accuracy', () => {
    const [reading] = encodeTrack([
      { ...TRACK[0]!, latitude: 39.92510123456, accuracyM: 4.26 },
    ]).readings;
    expect(reading?.[0]).toBe(39.9251012);
    expect(reading?.[2]).toBe(4.3);
  });

  it('encodes an empty track as an empty list', () => {
    expect(decodeTrack(encodeTrack([]))).toEqual([]);
  });

  it.each([
    ['nothing', undefined],
    ['a string', 'track'],
    ['an unknown version', { version: 2, firstRecordedAt: '2026-12-03T09:15:00.000Z', readings: [] }],
    ['readings that are not a list', { version: 1, firstRecordedAt: '2026-12-03T09:15:00.000Z', readings: {} }],
    ['an unreadable start time', { version: 1, firstRecordedAt: 'dün', readings: [[1, 2, 3, 0, 0]] }],
  ])('reads %s as an empty track', (_name, stored) => {
    expect(decodeTrack(stored)).toEqual([]);
  });

  it('skips a malformed reading and keeps the rest', () => {
    const stored = encodeTrack(TRACK);
    const broken = {
      ...stored,
      readings: [stored.readings[0], ['x', 1, 2, 3, 0], stored.readings[2]],
    };
    expect(decodeTrack(broken)).toEqual([TRACK[0], TRACK[2]]);
  });
});

describe('saveTrack, loadTrack and removeTracks', () => {
  beforeEach(() => kv.reset());

  it('saves under the area’s own key and loads it back', async () => {
    await saveTrack('area-1', TRACK);

    expect(kv.values.has(trackStorageKey('area-1'))).toBe(true);
    await expect(loadTrack('area-1')).resolves.toEqual(TRACK);
  });

  it('loads an empty track for an area without one', async () => {
    await expect(loadTrack('missing')).resolves.toEqual([]);
  });

  it('loads an empty track when the stored text is not JSON', async () => {
    kv.values.set(trackStorageKey('area-1'), '{not json');
    await expect(loadTrack('area-1')).resolves.toEqual([]);
  });

  it('rejects when the write fails, so the caller can keep the draft', async () => {
    kv.setItem.mockRejectedValueOnce(new Error('disk full'));
    await expect(saveTrack('area-1', TRACK)).rejects.toThrow('disk full');
  });

  it('removes only the named tracks', async () => {
    await saveTrack('a', TRACK);
    await saveTrack('b', TRACK);

    await removeTracks(['a']);

    expect(kv.values.has(trackStorageKey('a'))).toBe(false);
    expect(kv.values.has(trackStorageKey('b'))).toBe(true);
  });

  it('does not reject when a removal fails', async () => {
    kv.removeItem.mockRejectedValueOnce(new Error('locked'));
    await expect(removeTracks(['a'])).resolves.toBeUndefined();
  });
});
