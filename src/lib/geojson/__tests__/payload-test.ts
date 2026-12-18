import type { Area, Point, TrackPoint } from '@/types/domain';

import { buildExportPayload, utf8ByteLength } from '../payload';

const EXPORTED_AT = '2026-12-03T11:02:11.000Z';

function point(id: string, latitude: number, longitude: number): Point {
  return {
    id,
    role: 'corner',
    latitude,
    longitude,
    originalLatitude: null,
    originalLongitude: null,
    altitudeM: null,
    accuracyM: 2.8,
    spreadM: null,
    sampleCount: 5,
    edited: false,
    capturedAt: '2026-12-03T09:15:40.000Z',
  };
}

function area(overrides: Partial<Area> & { id: string }): Area {
  return {
    externalId: null,
    name: 'Kuzey Otopark Alanı',
    mode: 'quad',
    parts: [
      {
        id: `${overrides.id}-1`,
        points: [
          point('p1', 39.925101, 32.866012),
          point('p2', 39.925134, 32.867201),
          point('p3', 39.925902, 32.867188),
          point('p4', 39.925871, 32.866034),
        ],
        side: null,
      },
    ],
    trackPointCount: 0,
    activeDurationSec: 540,
    startedAt: '2026-12-03T09:14:05.000Z',
    finishedAt: '2026-12-03T09:23:05.000Z',
    createdAt: '2026-12-03T09:23:05.000Z',
    updatedAt: '2026-12-03T09:23:05.000Z',
    ...overrides,
  };
}

const ONE = area({ id: 'a1' });

describe('utf8ByteLength', () => {
  it('counts ASCII as one byte each', () => {
    expect(utf8ByteLength('')).toBe(0);
    expect(utf8ByteLength('geosaha')).toBe(7);
  });

  it('counts Turkish letters as two bytes', () => {
    // ç ğ ı ö ş ü all sit in the two-byte range.
    expect(utf8ByteLength('ç')).toBe(2);
    expect(utf8ByteLength('Çankaya')).toBe(8);
  });

  it('counts an astral character once, as four bytes', () => {
    expect(utf8ByteLength('😀')).toBe(4);
  });

  it('counts each range by its code point, not by its look', () => {
    // '·' (U+00B7) and '²' (U+00B2) sit below U+0800, so two bytes each.
    expect(utf8ByteLength('·')).toBe(2);
    expect(utf8ByteLength('m²')).toBe(3);
    // '—' (U+2014) is above it, so three.
    expect(utf8ByteLength('—')).toBe(3);
  });
});

describe('buildExportPayload', () => {
  it('names a single file after the area and the moment it was finished', () => {
    const payload = buildExportPayload([ONE], EXPORTED_AT);

    // finishedAt is 09:23 UTC, which is 12:23 in Türkiye.
    expect(payload.fileName).toBe('kuzey-otopark-alani_20261203-1223.geojson');
  });

  it('names a multi-area file after the count and the export time', () => {
    const payload = buildExportPayload(
      [ONE, area({ id: 'a2' })],
      EXPORTED_AT,
    );

    expect(payload.fileName).toBe('geosaha_2-alan_20261203-1402.geojson');
  });

  it('counts the areas and the points written', () => {
    const payload = buildExportPayload(
      [ONE, area({ id: 'a2' })],
      EXPORTED_AT,
    );

    expect(payload.areaCount).toBe(2);
    expect(payload.pointCount).toBe(8);
  });

  it('reports the byte length of the text it produced', () => {
    const payload = buildExportPayload([ONE], EXPORTED_AT);

    expect(payload.byteLength).toBe(utf8ByteLength(payload.text));
    // Turkish letters in the name mean bytes outnumber characters, so the
    // size shown in the preview is not simply the string length.
    expect(payload.byteLength).toBeGreaterThan(payload.text.length);
  });

  it('produces text that parses back as the collection', () => {
    const payload = buildExportPayload([ONE], EXPORTED_AT);
    const parsed: unknown = JSON.parse(payload.text);

    expect(parsed).toMatchObject({
      type: 'FeatureCollection',
      geosaha: { areaCount: 1 },
    });
  });

  it('reports no problems for a well-formed export', () => {
    expect(
      buildExportPayload([ONE], EXPORTED_AT).problems,
    ).toEqual([]);
  });

  it('skips an area that cannot form a ring and names the file by the count', () => {
    const broken = area({
      id: 'a2',
      parts: [{ id: 'a2-1', points: [point('p1', 39.9, 32.8)], side: null }],
    });
    const payload = buildExportPayload(
      [ONE, broken],
      EXPORTED_AT,
    );

    // Two areas in, one written: the name must not claim to be the single
    // area's own file.
    expect(payload.areaCount).toBe(1);
    expect(payload.pointCount).toBe(4);
    expect(payload.fileName).toBe('geosaha_1-alan_20261203-1402.geojson');
  });

  it('falls back to a generic name when the area has none', () => {
    const unnamed = area({ id: 'a3', name: '   ' });
    const payload = buildExportPayload([unnamed], EXPORTED_AT);

    expect(payload.fileName).toBe('alan_20261203-1223.geojson');
  });

  it('writes an empty collection rather than throwing on no areas', () => {
    const payload = buildExportPayload([], EXPORTED_AT);

    expect(payload.areaCount).toBe(0);
    expect(payload.pointCount).toBe(0);
    expect(payload.trackPointCount).toBe(0);
    expect(payload.fileName).toBe('geosaha_0-alan_20261203-1402.geojson');
  });
});

describe('buildExportPayload with a walked track', () => {
  const WALK: TrackPoint[] = [0, 1, 2].map((second) => ({
    latitude: 39.925101 + second * 0.00002,
    longitude: 32.866012,
    accuracyM: 3,
    recordedAt: `2026-12-03T09:15:4${second}.000Z`,
    segment: 0,
  }));
  const FREE = area({ id: 'f1', mode: 'free', trackPointCount: WALK.length });

  it('counts the track readings apart from the points', () => {
    const payload = buildExportPayload(
      [FREE],
      EXPORTED_AT,
      new Map([[FREE.id, WALK]]),
    );

    expect(payload.pointCount).toBe(4);
    expect(payload.trackPointCount).toBe(3);
    expect(payload.problems).toEqual([]);
  });

  it('says so when a recorded walk could not be read', () => {
    const payload = buildExportPayload([FREE], EXPORTED_AT, new Map());

    expect(payload.trackPointCount).toBe(0);
    expect(payload.problems).toEqual([
      {
        path: 'features[0]',
        message: 'the walked track of this area is missing from the file',
      },
    ]);
  });

  it('expects no track from a quad area', () => {
    const quad = area({ id: 'q1', trackPointCount: 12 });
    expect(buildExportPayload([quad], EXPORTED_AT).problems).toEqual([]);
  });
});
