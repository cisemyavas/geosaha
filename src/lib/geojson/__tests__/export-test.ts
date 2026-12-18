import { makeArea, makePoint } from '@/test-support/fixtures';
import type { Area, Point, Side } from '@/types/domain';

import {
  areaIdValue,
  buildAreaCollection,
  serializeAreaCollection,
  toCounterClockwiseRing,
} from '../export';
import type { AreaFeatureCollection } from '../types';
import { validateAreaCollection } from '../validate';

/** The sample the format was agreed on, character for character. */
const SAMPLE = `{
  "type": "FeatureCollection",
  "name": "Örnek Cadde",
  "areaId": 6000,
  "features": [
    {
      "type": "Feature",
      "properties": {
        "side": "L"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [28.977000, 41.008030],
            [28.977550, 41.008030],
            [28.977550, 41.008057],
            [28.977000, 41.008057],
            [28.977000, 41.008030]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "side": "L"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [28.977650, 41.008030],
            [28.978200, 41.008030],
            [28.978200, 41.008057],
            [28.977650, 41.008057],
            [28.977650, 41.008030]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "side": "R"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [28.977000, 41.007943],
            [28.978200, 41.007943],
            [28.978200, 41.007970],
            [28.977000, 41.007970],
            [28.977000, 41.007943]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "side": "RL"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [28.978260, 41.007943],
            [28.978500, 41.007943],
            [28.978500, 41.008057],
            [28.978260, 41.008057],
            [28.978260, 41.007943]
          ]
        ]
      }
    }
  ]
}`;

type SampleFile = {
  name: string;
  areaId: number;
  features: {
    properties: { side: Side };
    geometry: { coordinates: [number, number][][] };
  }[];
};

const sample = JSON.parse(SAMPLE) as SampleFile;

/** Corners as a surveyor would have measured them: no closing repeat. */
function corners(ring: readonly [number, number][], prefix: string): Point[] {
  return ring.slice(0, -1).map(([longitude, latitude], index) =>
    makePoint({ id: `${prefix}${index + 1}`, longitude, latitude }),
  );
}

/** The sample's area as the app stores it after measuring its four parts. */
function sampleArea(overrides: Partial<Area> = {}): Area {
  return makeArea({
    id: 'sample',
    name: sample.name,
    externalId: String(sample.areaId),
    parts: sample.features.map((feature, index) => ({
      id: `sample-${index + 1}`,
      side: feature.properties.side,
      points: corners(feature.geometry.coordinates[0] ?? [], `s${index + 1}-`),
    })),
    ...overrides,
  });
}

/** A single-part area around the given corners. */
function areaOf(points: Point[], overrides: Partial<Area> = {}): Area {
  return makeArea({
    id: 'one',
    name: 'Kuzey Otopark Alanı',
    externalId: '6001',
    parts: [{ id: 'one-1', points, side: 'R' }],
    ...overrides,
  });
}

function collectionOf(area: Area): AreaFeatureCollection {
  const build = buildAreaCollection(area);
  if (!build.ok) throw new Error(`not writable: ${build.blockers.join(', ')}`);
  return build.collection;
}

function write(area: Area): string {
  return serializeAreaCollection(collectionOf(area));
}

const SQUARE = [
  makePoint({ id: 'p1', latitude: 39.925101, longitude: 32.866012 }),
  makePoint({ id: 'p2', latitude: 39.925134, longitude: 32.867201 }),
  makePoint({ id: 'p3', latitude: 39.925902, longitude: 32.867188 }),
  makePoint({ id: 'p4', latitude: 39.925871, longitude: 32.866034 }),
];

describe('the written file', () => {
  it('reproduces the agreed sample character for character', () => {
    expect(write(sampleArea())).toBe(SAMPLE);
  });

  it('writes a part measured clockwise counter-clockwise, from its first corner', () => {
    const area = sampleArea();
    const clockwise: Area = {
      ...area,
      parts: area.parts.map((part) => {
        const [first, ...rest] = part.points;
        return { ...part, points: first ? [first, ...rest.reverse()] : [] };
      }),
    };

    expect(write(clockwise)).toBe(SAMPLE);
  });

  it('carries the agreed fields and nothing else', () => {
    const text = write(sampleArea());
    const file = JSON.parse(text) as Record<string, unknown> & {
      features: (Record<string, unknown> & {
        properties: Record<string, unknown>;
        geometry: Record<string, unknown>;
      })[];
    };

    expect(Object.keys(file)).toEqual(['type', 'name', 'areaId', 'features']);
    for (const feature of file.features) {
      expect(Object.keys(feature)).toEqual(['type', 'properties', 'geometry']);
      expect(Object.keys(feature.properties)).toEqual(['side']);
      expect(Object.keys(feature.geometry)).toEqual(['type', 'coordinates']);
    }
  });

  it('leaves times, accuracies and internal ids on the phone', () => {
    const area = sampleArea();
    const text = write(area);

    expect(text).not.toContain('2026-');
    expect(text).not.toContain(area.id);
    expect(text).not.toContain('s1-1');
    for (const word of ['accuracy', 'captured', 'started', 'finished', 'track', 'mode']) {
      expect(text.toLowerCase()).not.toContain(word);
    }
  });

  it('rounds to six decimals and keeps the trailing zeros', () => {
    const text = write(
      areaOf([
        makePoint({ id: 'a', latitude: 39.92510049, longitude: 32.8660126 }),
        ...SQUARE.slice(1),
      ]),
    );

    expect(text).toContain('[32.866013, 39.925100]');
  });

  it('writes a minus zero as zero', () => {
    const text = write(
      areaOf([
        makePoint({ id: 'a', latitude: 0, longitude: -0.0000004 }),
        makePoint({ id: 'b', latitude: 0, longitude: 0.0001 }),
        makePoint({ id: 'c', latitude: 0.0001, longitude: 0.0001 }),
        makePoint({ id: 'd', latitude: 0.0001, longitude: -0.0000004 }),
      ]),
    );

    expect(text).toContain('[0.000000, 0.000000]');
    expect(text).not.toContain('-0.000000');
  });

  it('closes every ring on its first corner', () => {
    for (const feature of collectionOf(sampleArea()).features) {
      const [ring = []] = feature.geometry.coordinates;
      expect(ring).toHaveLength(5);
      expect(ring.at(-1)).toEqual(ring[0]);
    }
  });

  it('writes each part as its own Polygon, in measuring order, with its side', () => {
    const { features } = collectionOf(sampleArea());

    expect(features.map((feature) => feature.geometry.type)).toEqual([
      'Polygon',
      'Polygon',
      'Polygon',
      'Polygon',
    ]);
    expect(features.map((feature) => feature.properties.side)).toEqual([
      'L',
      'L',
      'R',
      'RL',
    ]);
  });

  it('leaves out a part too small to outline and keeps the rest', () => {
    const area = sampleArea();
    const withStray: Area = {
      ...area,
      parts: [
        ...area.parts,
        { id: 'stray', points: [makePoint({ id: 'x' })], side: 'L' },
      ],
    };

    expect(write(withStray)).toBe(SAMPLE);
  });

  it('writes the name as JSON text, quotes and all', () => {
    const name = 'Kuzey "B" Blok \\ Çıkış';
    const file = JSON.parse(write(areaOf(SQUARE, { name }))) as { name: string };

    expect(file.name).toBe(name);
  });

  it('writes an ID with letters as text', () => {
    const text = write(areaOf(SQUARE, { externalId: 'KO-6000' }));

    expect(text).toContain('\n  "areaId": "KO-6000",\n');
  });

  it('writes an ID of digits as a number', () => {
    const text = write(areaOf(SQUARE, { externalId: ' 6001 ' }));

    expect(text).toContain('\n  "areaId": 6001,\n');
  });

  it('parses back as exactly the collection it was written from', () => {
    const collection = collectionOf(sampleArea());

    expect(JSON.parse(serializeAreaCollection(collection))).toEqual(collection);
  });
});

describe('areaIdValue', () => {
  it('turns digits without a leading zero into a number', () => {
    expect(areaIdValue('6000')).toBe(6000);
    expect(areaIdValue('0')).toBe(0);
    expect(areaIdValue(' 6000 ')).toBe(6000);
  });

  it('keeps every other ID as the text that was typed', () => {
    for (const id of ['0600', 'A-12', '12a', '-5', '6.5', '1e3', '٦٠٠٠']) {
      expect(areaIdValue(id)).toBe(id);
    }
  });

  it('keeps a number too long for JSON to carry exactly as text', () => {
    expect(areaIdValue('9007199254740993')).toBe('9007199254740993');
  });
});

describe('areas the format cannot hold', () => {
  it('refuses an area without an ID', () => {
    expect(buildAreaCollection(sampleArea({ externalId: null }))).toEqual({
      ok: false,
      blockers: ['noAreaId'],
    });
    expect(buildAreaCollection(sampleArea({ externalId: '   ' }))).toEqual({
      ok: false,
      blockers: ['noAreaId'],
    });
  });

  it('refuses an area with a part that has no side', () => {
    const area = sampleArea();
    const unsided: Area = {
      ...area,
      parts: area.parts.map((part, index) =>
        index === 2 ? { ...part, side: null } : part,
      ),
    };

    expect(buildAreaCollection(unsided)).toEqual({
      ok: false,
      blockers: ['noSide'],
    });
  });

  it('names both reasons for an area measured before either was asked', () => {
    const old = makeArea({ id: 'old' });

    expect(buildAreaCollection(old)).toEqual({
      ok: false,
      blockers: ['noAreaId', 'noSide'],
    });
  });

  it('refuses an area with no part to outline', () => {
    const area = areaOf([makePoint({ id: 'a' }), makePoint({ id: 'b' })]);

    expect(buildAreaCollection(area)).toEqual({
      ok: false,
      blockers: ['noShape'],
    });
  });

  it('does not hold a sideless part against the area when it is left out anyway', () => {
    const area = sampleArea();
    const withStray: Area = {
      ...area,
      parts: [...area.parts, { id: 'stray', points: [], side: null }],
    };

    expect(buildAreaCollection(withStray).ok).toBe(true);
  });
});

describe('validateAreaCollection', () => {
  function withRing(ring: [number, number][]): AreaFeatureCollection {
    const collection = collectionOf(sampleArea());
    const [first] = collection.features;
    if (!first) throw new Error('expected a feature');
    return {
      ...collection,
      features: [
        { ...first, geometry: { type: 'Polygon', coordinates: [ring] } },
      ],
    };
  }

  function messages(collection: AreaFeatureCollection): string[] {
    return validateAreaCollection(collection).map((problem) => problem.message);
  }

  const CCW: [number, number][] = [
    [28.977, 41.00803],
    [28.97755, 41.00803],
    [28.97755, 41.008057],
    [28.977, 41.00803],
  ];

  it('accepts the agreed sample', () => {
    expect(validateAreaCollection(collectionOf(sampleArea()))).toEqual([]);
  });

  it('flags a clockwise ring', () => {
    expect(messages(withRing([...CCW].reverse()))).toEqual([
      'the ring must run counter-clockwise',
    ]);
  });

  it('flags an open ring', () => {
    expect(
      messages(withRing([...CCW.slice(0, 3), [28.977, 41.008057]])),
    ).toContain('the ring must repeat its first position at the end');
  });

  it('flags a ring too short to be one', () => {
    expect(messages(withRing(CCW.slice(0, 3)))).toEqual([
      'a linear ring needs at least 4 positions',
    ]);
  });

  it('flags more than six decimals', () => {
    const ring: [number, number][] = [
      [28.9770001, 41.00803],
      ...CCW.slice(1, 3),
      [28.9770001, 41.00803],
    ];

    expect(messages(withRing(ring))).toContain(
      'longitude carries more than 6 decimals',
    );
  });

  it('flags a position out of range', () => {
    const ring: [number, number][] = [
      [200, 41.00803],
      ...CCW.slice(1, 3),
      [200, 41.00803],
    ];

    expect(messages(withRing(ring))).toContain('longitude out of range');
  });

  it('flags a hole: the format carries outer rings only', () => {
    const collection = withRing(CCW);
    const [feature] = collection.features;
    if (!feature) throw new Error('expected a feature');
    feature.geometry.coordinates.push(CCW);

    expect(messages(collection)).toContain('must hold the outer ring only');
  });

  it('flags a property other than the side', () => {
    const collection = collectionOf(sampleArea());
    const [feature] = collection.features;
    if (!feature) throw new Error('expected a feature');
    Object.assign(feature.properties, { accuracyM: 2 });

    expect(messages(collection)).toContain(
      'must be exactly { side: RL, L or R }',
    );
  });

  it('flags an empty name, a bad ID and a file without polygons', () => {
    const collection: AreaFeatureCollection = {
      ...collectionOf(sampleArea()),
      name: ' ',
      areaId: '',
      features: [],
    };

    expect(messages(collection)).toEqual([
      'must not be empty',
      'must be a whole number or a non-empty text',
      'must hold at least one polygon',
    ]);
  });
});

describe('toCounterClockwiseRing', () => {
  it('reverses a clockwise ring', () => {
    const clockwise: [number, number][] = [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ];
    expect(signedArea(toCounterClockwiseRing(clockwise))).toBeGreaterThan(0);
  });

  it('leaves a counter-clockwise ring alone', () => {
    const counterClockwise: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ];
    expect(toCounterClockwiseRing(counterClockwise)).toEqual(counterClockwise);
  });

  it('passes a ring too short to wind straight through', () => {
    const stub: [number, number][] = [
      [0, 0],
      [1, 1],
    ];
    expect(toCounterClockwiseRing(stub)).toEqual(stub);
  });
});

/** Shoelace area; positive means counter-clockwise. */
function signedArea(ring: readonly [number, number][]): number {
  let total = 0;
  for (let index = 0; index < ring.length - 1; index += 1) {
    const current = ring[index];
    const next = ring[index + 1];
    if (!current || !next) continue;
    total += current[0] * next[1] - next[0] * current[1];
  }
  return total / 2;
}
