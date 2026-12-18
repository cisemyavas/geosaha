import { makeArea, squarePoints } from '@/test-support/fixtures';
import type { Area } from '@/types/domain';

import { buildExportPayload, utf8ByteLength } from '../payload';

/** A new single-part area: it has an ID and a side, so it can be written. */
function area(overrides: Partial<Area> & { id: string }): Area {
  return makeArea({
    externalId: '6000',
    name: 'Örnek Cadde',
    parts: [
      { id: `${overrides.id}-1`, points: squarePoints(10, overrides.id), side: 'L' },
    ],
    ...overrides,
  });
}

/** Three car parks measured as one region and saved together. */
const REGION = area({
  id: 'region',
  externalId: 'KO-7',
  name: 'Kuzey Otopark',
  parts: [
    { id: 'region-1', points: squarePoints(10, 'a'), side: 'L' },
    { id: 'region-2', points: squarePoints(12, 'b'), side: 'R' },
    { id: 'region-3', points: squarePoints(14, 'c'), side: 'RL' },
  ],
});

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
  it('makes one file per area, named after its ID and its name', () => {
    const payload = buildExportPayload([
      area({ id: 'a1' }),
      area({ id: 'a2', externalId: '6001', name: 'Güney Cadde' }),
    ]);

    expect(payload.files.map((file) => file.fileName)).toEqual([
      '6000_ornek-cadde.geojson',
      '6001_guney-cadde.geojson',
    ]);
    expect(payload.files.map((file) => file.id)).toEqual(['a1', 'a2']);
    expect(payload.skipped).toEqual([]);
  });

  it('keeps a region saved together in one file, a polygon per part', () => {
    const [file] = buildExportPayload([REGION]).files;
    if (!file) throw new Error('expected a file');

    const parsed = JSON.parse(file.text) as {
      areaId: unknown;
      features: { properties: { side: string } }[];
    };
    expect(file.fileName).toBe('ko-7_kuzey-otopark.geojson');
    expect(parsed.areaId).toBe('KO-7');
    expect(parsed.features.map((feature) => feature.properties.side)).toEqual([
      'L',
      'R',
      'RL',
    ]);
    expect(file.polygonCount).toBe(3);
    expect(file.cornerCount).toBe(12);
  });

  it('leaves out an area measured before the ID and the side were asked, and says why', () => {
    const old = makeArea({ id: 'old', name: 'Eski Alan' });
    const payload = buildExportPayload([area({ id: 'a1' }), old]);

    expect(payload.files.map((file) => file.id)).toEqual(['a1']);
    expect(payload.skipped).toEqual([
      { id: 'old', name: 'Eski Alan', blockers: ['noAreaId', 'noSide'] },
    ]);
  });

  it('reports the byte length of the text it produced', () => {
    const [file] = buildExportPayload([area({ id: 'a1' })]).files;
    if (!file) throw new Error('expected a file');

    expect(file.byteLength).toBe(utf8ByteLength(file.text));
    // The Turkish letter in the name means bytes outnumber characters, so the
    // size shown in the preview is not simply the string length.
    expect(file.byteLength).toBeGreaterThan(file.text.length);
  });

  it('reports no problems for a well-formed file', () => {
    const payload = buildExportPayload([area({ id: 'a1' }), REGION]);

    expect(payload.files.flatMap((file) => file.problems)).toEqual([]);
  });

  it('writes the same file name for the same area exported again', () => {
    const first = buildExportPayload([area({ id: 'a1' })]);
    const again = buildExportPayload([area({ id: 'a1' })]);

    expect(again.files[0]?.fileName).toBe(first.files[0]?.fileName);
    expect(again.files[0]?.text).toBe(first.files[0]?.text);
  });

  it('builds nothing from no areas rather than throwing', () => {
    expect(buildExportPayload([])).toEqual({ files: [], skipped: [] });
  });
});
