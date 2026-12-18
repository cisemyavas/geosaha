import { offsetByMeters } from '@/lib/geo/coordinates';
import type { Area, Point, TrackPoint } from '@/types/domain';

import {
  buildFeatureCollection,
  serializeFeatureCollection,
  toCounterClockwiseRing,
} from '../export';
import { GEOSAHA_SCHEMA_VERSION, isTrackFeature } from '../types';
import { validateFeatureCollection } from '../validate';

const EXPORTED_AT = '2026-12-03T11:02:11.000Z';

function point(overrides: Partial<Point> & { id: string }): Point {
  return {
    role: 'corner',
    latitude: 39.925101,
    longitude: 32.866012,
    originalLatitude: null,
    originalLongitude: null,
    altitudeM: null,
    accuracyM: 2.8,
    spreadM: null,
    sampleCount: 5,
    edited: false,
    capturedAt: '2026-12-03T09:15:40.000Z',
    ...overrides,
  };
}

const PARCEL: Point[] = [
  point({ id: 'p1', latitude: 39.925101, longitude: 32.866012 }),
  point({ id: 'p2', latitude: 39.925134, longitude: 32.867201 }),
  point({ id: 'p3', latitude: 39.925902, longitude: 32.867188 }),
  point({ id: 'p4', latitude: 39.925871, longitude: 32.866034 }),
];

/** A second parcel a little to the east, for regions of several parts. */
const EAST_PARCEL: Point[] = [
  point({ id: 'e1', latitude: 39.9251, longitude: 32.869, accuracyM: 4 }),
  point({ id: 'e2', latitude: 39.9251, longitude: 32.87, accuracyM: 4 }),
  point({ id: 'e3', latitude: 39.9258, longitude: 32.87, accuracyM: 4 }),
];

/** Matches the worked example in the project spec. */
const AREA: Area = {
  id: '3f2b8c1e-0000-4000-8000-000000000001',
  externalId: null,
  name: 'Kuzey Otopark Alanı',
  mode: 'quad',
  parts: [{ id: 'part-1', points: PARCEL, side: null }],
  trackPointCount: 0,
  activeDurationSec: 540,
  startedAt: '2026-12-03T09:14:05.000Z',
  finishedAt: '2026-12-03T09:23:05.000Z',
  createdAt: '2026-12-03T09:23:05.000Z',
  updatedAt: '2026-12-03T09:23:05.000Z',
};

/** The example area with its single part replaced. */
function withPoints(points: Point[], overrides: Partial<Area> = {}): Area {
  return { ...AREA, parts: [{ id: 'part-1', points, side: null }], ...overrides };
}

/** The example area as a region of the given parts. */
function withParts(...parts: Point[][]): Area {
  return {
    ...AREA,
    parts: parts.map((points, index) => ({
      id: `part-${index + 1}`,
      points,
      side: null,
    })),
  };
}

function build(areas: readonly Area[] = [AREA]) {
  return buildFeatureCollection(areas, EXPORTED_AT);
}

function pointProperties(collection: ReturnType<typeof build>) {
  return collection.features.flatMap((f) =>
    f.properties.featureType === 'point' ? [f.properties] : [],
  );
}

describe('buildFeatureCollection', () => {
  it('writes a FeatureCollection with the geosaha metadata block', () => {
    const collection = build();

    expect(collection.type).toBe('FeatureCollection');
    expect(collection.geosaha).toEqual({
      schemaVersion: GEOSAHA_SCHEMA_VERSION,
      exportedAt: '2026-12-03T14:02:11+03:00',
      areaCount: 1,
    });
  });

  it('emits one Polygon plus one Point per vertex', () => {
    const collection = build();

    const polygons = collection.features.filter(
      (f) => f.geometry.type === 'Polygon',
    );
    const points = collection.features.filter(
      (f) => f.geometry.type === 'Point',
    );

    expect(polygons).toHaveLength(1);
    expect(points).toHaveLength(4);
  });

  it('carries exactly the area properties of schema 4', () => {
    const [areaFeature] = build().features;
    if (!areaFeature || areaFeature.properties.featureType !== 'area') {
      throw new Error('expected an area feature first');
    }

    expect(areaFeature.id).toBe(AREA.id);
    // toEqual, not toMatchObject: the place fields, surveyor and the computed
    // totals must be gone, not merely outnumbered.
    expect(areaFeature.properties).toEqual({
      featureType: 'area',
      name: 'Kuzey Otopark Alanı',
      mode: 'quad',
      modeLabel: 'Dörtgen',
      partCount: 1,
      pointCount: 4,
      avgAccuracyM: 2.8,
      startedAt: '2026-12-03T12:14:05+03:00',
      finishedAt: '2026-12-03T12:23:05+03:00',
      durationSec: 540,
    });
  });

  it('numbers points from 1 in ring order, all in part 1', () => {
    const properties = pointProperties(build());
    expect(properties.map((p) => p.seq)).toEqual([1, 2, 3, 4]);
    expect(properties.map((p) => p.part)).toEqual([1, 1, 1, 1]);
  });

  it('uses each point id as its Feature id', () => {
    const points = build().features.filter(
      (f) => f.properties.featureType === 'point',
    );
    expect(points.map((f) => f.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('labels point roles in Turkish', () => {
    const area = withPoints(
      [
        point({ id: 'a', role: 'start' }),
        point({ id: 'b', role: 'pin', latitude: 39.9252 }),
        point({ id: 'c', role: 'track', latitude: 39.9253 }),
      ],
      { mode: 'free' },
    );

    const labels = build([area])
      .features.filter((f) => f.properties.featureType === 'point')
      .map((f) =>
        f.properties.featureType === 'point' ? f.properties.roleLabel : '',
      );

    expect(labels).toEqual(['Başlangıç', 'Pin', 'İz']);
  });

  it('reports a corrected point with its original position', () => {
    const area = withPoints([
      point({
        id: 'moved',
        latitude: 39.93,
        longitude: 32.87,
        originalLatitude: 39.925101,
        originalLongitude: 32.866012,
        edited: true,
      }),
      ...PARCEL.slice(1),
    ]);

    const moved = build([area]).features.find((f) => f.id === 'moved');
    if (!moved || moved.properties.featureType !== 'point') {
      throw new Error('expected the corrected point');
    }

    expect(moved.properties.edited).toBe(true);
    expect(moved.properties.originalLatitude).toBe(39.925101);
    expect(moved.properties.originalLongitude).toBe(32.866012);
    expect(moved.geometry.coordinates).toEqual([32.87, 39.93]);
  });

  it('closes the ring and writes positions as [longitude, latitude]', () => {
    const [areaFeature] = build().features;
    if (!areaFeature || areaFeature.geometry.type !== 'Polygon') {
      throw new Error('expected a polygon');
    }

    const ring = areaFeature.geometry.coordinates[0];
    expect(ring).toHaveLength(5);
    expect(ring?.[0]).toEqual(ring?.[4]);
    // Longitude first, then latitude.
    expect(ring?.[0]).toEqual([32.866012, 39.925101]);
  });

  it('winds the exterior ring counter-clockwise', () => {
    const [areaFeature] = build().features;
    if (!areaFeature || areaFeature.geometry.type !== 'Polygon') {
      throw new Error('expected a polygon');
    }
    const ring = areaFeature.geometry.coordinates[0] ?? [];
    expect(signedArea(ring)).toBeGreaterThan(0);
  });

  it('exports several areas in order', () => {
    const second: Area = { ...AREA, id: 'second', name: 'B' };
    const collection = build([AREA, second]);

    expect(collection.geosaha.areaCount).toBe(2);
    expect(collection.features).toHaveLength(10);
    expect(collection.features[0]?.id).toBe(AREA.id);
    expect(collection.features[5]?.id).toBe('second');
  });

  it('skips an area that cannot form a ring', () => {
    const broken = withPoints([point({ id: 'only' })], { id: 'broken' });
    const collection = build([broken]);

    expect(collection.geosaha.areaCount).toBe(0);
    expect(collection.features).toHaveLength(0);
  });

  it('writes a region of several parts as one MultiPolygon', () => {
    const [areaFeature] = build([withParts(PARCEL, EAST_PARCEL)]).features;
    if (!areaFeature || areaFeature.geometry.type !== 'MultiPolygon') {
      throw new Error('expected a MultiPolygon');
    }

    const polygons = areaFeature.geometry.coordinates;
    expect(polygons).toHaveLength(2);
    for (const [ring] of polygons) {
      expect(ring?.[0]).toEqual(ring?.at(-1));
      expect(signedArea(ring ?? [])).toBeGreaterThan(0);
    }
    expect(areaFeature.properties).toMatchObject({ partCount: 2, pointCount: 7 });
  });

  it('numbers points within their part', () => {
    const properties = pointProperties(build([withParts(PARCEL, EAST_PARCEL)]));

    expect(properties.map((p) => [p.part, p.seq])).toEqual([
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 1],
      [2, 2],
      [2, 3],
    ]);
  });

  it('takes the median accuracy over every part', () => {
    // Four points at 2.8 m and three at 4 m: the median is 2.8.
    const [areaFeature] = build([withParts(PARCEL, EAST_PARCEL)]).features;
    expect(areaFeature?.properties).toMatchObject({ avgAccuracyM: 2.8 });
  });

  it('leaves out a part that cannot form a ring and keeps the rest', () => {
    const collection = build([withParts(PARCEL, [point({ id: 'stray' })])]);
    const [areaFeature] = collection.features;

    expect(areaFeature?.geometry.type).toBe('Polygon');
    expect(areaFeature?.properties).toMatchObject({ partCount: 1, pointCount: 4 });
    expect(collection.features.some((f) => f.id === 'stray')).toBe(false);
    expect(validateFeatureCollection(collection)).toEqual([]);
  });

  it('serializes to pretty-printed JSON that parses back', () => {
    const collection = build();
    const text = serializeFeatureCollection(collection);

    expect(text).toContain('\n  ');
    expect(JSON.parse(text)).toEqual(collection);
  });
});

describe('validateFeatureCollection', () => {
  it('accepts a freshly built export', () => {
    expect(validateFeatureCollection(build())).toEqual([]);
  });

  it('accepts a free-mode export', () => {
    const area = withPoints(
      [
        point({ id: 'a', role: 'start' }),
        point({ id: 'b', role: 'pin', latitude: 39.9255 }),
        point({ id: 'c', role: 'track', latitude: 39.9258, longitude: 32.8668 }),
      ],
      { mode: 'free', trackPointCount: 120 },
    );
    expect(validateFeatureCollection(build([area]))).toEqual([]);
  });

  it('accepts a region export', () => {
    expect(
      validateFeatureCollection(build([withParts(PARCEL, EAST_PARCEL)])),
    ).toEqual([]);
  });

  it('catches a single part written as a MultiPolygon', () => {
    const collection = build();
    const [areaFeature] = collection.features;
    if (!areaFeature || areaFeature.geometry.type !== 'Polygon') {
      throw new Error('expected a polygon');
    }
    areaFeature.geometry = {
      type: 'MultiPolygon',
      coordinates: [areaFeature.geometry.coordinates],
    };

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('a single part must be written as a Polygon');
  });

  it('catches a partCount that disagrees with the geometry', () => {
    const collection = build([withParts(PARCEL, EAST_PARCEL)]);
    const [areaFeature] = collection.features;
    if (!areaFeature || areaFeature.properties.featureType !== 'area') {
      throw new Error('expected an area feature');
    }
    areaFeature.properties.partCount = 1;

    expect(validateFeatureCollection(collection).map((p) => p.path)).toContain(
      'features[0].properties.partCount',
    );
  });

  it('catches a broken ring inside a MultiPolygon', () => {
    const collection = build([withParts(PARCEL, EAST_PARCEL)]);
    const [areaFeature] = collection.features;
    if (!areaFeature || areaFeature.geometry.type !== 'MultiPolygon') {
      throw new Error('expected a MultiPolygon');
    }
    // Moves the closing position so it no longer repeats the first.
    const ring = areaFeature.geometry.coordinates[1]?.[0];
    ring?.splice(-1, 1, [32.871, 39.926]);

    const problems = validateFeatureCollection(collection);
    expect(problems).toContainEqual({
      path: 'features[0].geometry.coordinates[1][0]',
      message: 'the ring must repeat its first position at the end',
    });
  });

  it('catches a ring that does not repeat its first position', () => {
    const collection = build();
    const [areaFeature] = collection.features;
    if (!areaFeature || areaFeature.geometry.type !== 'Polygon') {
      throw new Error('expected a polygon');
    }
    areaFeature.geometry.coordinates[0]?.pop();

    const problems = validateFeatureCollection(collection);
    expect(problems.map((p) => p.message)).toContain(
      'the ring must repeat its first position at the end',
    );
  });

  it('catches a timestamp written without the +03:00 offset', () => {
    const collection = build();
    const [areaFeature] = collection.features;
    if (!areaFeature || areaFeature.properties.featureType !== 'area') {
      throw new Error('expected an area feature');
    }
    areaFeature.properties.startedAt = '2026-12-03T12:14:05Z';

    const problems = validateFeatureCollection(collection);
    expect(problems.some((p) => p.path.endsWith('startedAt'))).toBe(true);
  });

  it('catches an areaCount that disagrees with the features', () => {
    const collection = build();
    collection.geosaha.areaCount = 7;

    expect(validateFeatureCollection(collection).map((p) => p.path)).toContain(
      'geosaha.areaCount',
    );
  });

  it('catches an unedited point that carries an original position', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.properties.featureType !== 'point') {
      throw new Error('expected a point feature');
    }
    pointFeature.properties.originalLatitude = 39.9;

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('an unedited point must not carry an original position');
  });

  it('catches an edited point missing its original position', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.properties.featureType !== 'point') {
      throw new Error('expected a point feature');
    }
    pointFeature.properties.edited = true;

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('an edited point must carry its original position');
  });

  it('catches a coordinate out of range', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.geometry.type !== 'Point') {
      throw new Error('expected a point feature');
    }
    pointFeature.geometry.coordinates = [200, 39.9];

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('longitude out of range');
  });

  it('catches a wrong schema version', () => {
    const collection = build();
    collection.geosaha.schemaVersion = 1;

    expect(validateFeatureCollection(collection).map((p) => p.path)).toContain(
      'geosaha.schemaVersion',
    );
  });

  it('catches a wrong collection type', () => {
    const collection = build();
    // Simulates a hand-edited or third-party file.
    (collection as { type: string }).type = 'Feature';

    expect(validateFeatureCollection(collection).map((p) => p.path)).toContain(
      'type',
    );
  });

  it('catches an exportedAt without the offset', () => {
    const collection = build();
    collection.geosaha.exportedAt = '2026-12-03T14:02:11Z';

    expect(validateFeatureCollection(collection).map((p) => p.path)).toContain(
      'geosaha.exportedAt',
    );
  });

  it('catches a feature with a wrong type or a missing id', () => {
    const collection = build();
    const [first] = collection.features;
    if (!first) throw new Error('expected a feature');
    (first as { type: string }).type = 'Geometry';
    (first as { id: string }).id = '';

    const paths = validateFeatureCollection(collection).map((p) => p.path);
    expect(paths).toContain('features[0].type');
    expect(paths).toContain('features[0].id');
  });

  it('catches a polygon reporting fewer than three points', () => {
    const collection = build();
    const [areaFeature] = collection.features;
    if (!areaFeature || areaFeature.properties.featureType !== 'area') {
      throw new Error('expected an area feature');
    }
    areaFeature.properties.pointCount = 2;

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('a polygon needs at least 3 points');
  });

  it('catches a ring with too few positions', () => {
    const collection = build();
    const [areaFeature] = collection.features;
    if (!areaFeature || areaFeature.geometry.type !== 'Polygon') {
      throw new Error('expected a polygon');
    }
    areaFeature.geometry.coordinates = [[[32.8, 39.9]]];

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('a linear ring needs at least 4 positions');
  });

  it('catches a seq below 1', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.properties.featureType !== 'point') {
      throw new Error('expected a point feature');
    }
    pointFeature.properties.seq = 0;

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('seq starts at 1');
  });

  it('catches a part below 1', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.properties.featureType !== 'point') {
      throw new Error('expected a point feature');
    }
    pointFeature.properties.part = 0;

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('part starts at 1');
  });

  it('catches a recordedAt without the offset', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.properties.featureType !== 'point') {
      throw new Error('expected a point feature');
    }
    pointFeature.properties.recordedAt = '2026-12-03T12:15:40Z';

    expect(
      validateFeatureCollection(collection).some((p) =>
        p.path.endsWith('recordedAt'),
      ),
    ).toBe(true);
  });

  it('catches a latitude out of range', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.geometry.type !== 'Point') {
      throw new Error('expected a point feature');
    }
    pointFeature.geometry.coordinates = [32.8, 95];

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('latitude out of range');
  });

  it('catches a position that is not a number pair', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.geometry.type !== 'Point') {
      throw new Error('expected a point feature');
    }
    pointFeature.geometry.coordinates = ['32.8', 39.9] as unknown as [
      number,
      number,
    ];

    expect(
      validateFeatureCollection(collection).map((p) => p.message),
    ).toContain('must be [longitude, latitude]');
  });

  it('catches a coordinate carrying more than seven decimals', () => {
    const collection = build();
    const pointFeature = collection.features.find((f) => f.id === 'p2');
    if (!pointFeature || pointFeature.geometry.type !== 'Point') {
      throw new Error('expected a point feature');
    }
    pointFeature.geometry.coordinates = [32.8660123456, 39.9251012345];

    expect(
      validateFeatureCollection(collection).some((p) =>
        p.message.includes('more than 7 decimals'),
      ),
    ).toBe(true);
  });
});

describe('the walked track', () => {
  const ORIGIN = { latitude: 39.925101, longitude: 32.866012 };
  const STARTED_MS = Date.parse('2026-12-03T09:14:05.000Z');

  /** A trail reading `east` metres along, `second` seconds into the walk. */
  function reading(
    east: number,
    second: number,
    segment = 0,
    accuracyM: number | null = 3.456,
  ): TrackPoint {
    return {
      ...offsetByMeters(ORIGIN, east, 0),
      accuracyM,
      recordedAt: new Date(STARTED_MS + second * 1000).toISOString(),
      segment,
    };
  }

  const FREE = withPoints(PARCEL, { mode: 'free', trackPointCount: 4 });

  function withTrack(area: Area, track: TrackPoint[]) {
    return buildFeatureCollection(
      [area],
      EXPORTED_AT,
      new Map([[area.id, track]]),
    );
  }

  function trackOf(collection: ReturnType<typeof build>) {
    const feature = collection.features.find(isTrackFeature);
    if (!feature) throw new Error('expected a track feature');
    return feature;
  }

  it('writes an unbroken walk as one LineString, right after its area', () => {
    const track = [reading(0, 0), reading(2, 1), reading(4, 2), reading(6, 3, 0, null)];
    const collection = withTrack(FREE, track);

    expect(collection.features[1]?.properties.featureType).toBe('track');
    const feature = trackOf(collection);
    expect(feature.id).toBe(`${AREA.id}-track`);
    expect(feature.geometry.type).toBe('LineString');
    expect(feature.properties).toEqual({
      featureType: 'track',
      areaId: AREA.id,
      areaName: 'Kuzey Otopark Alanı',
      lineCount: 1,
      pointCount: 4,
      recordedAt: [
        '2026-12-03T12:14:05+03:00',
        '2026-12-03T12:14:06+03:00',
        '2026-12-03T12:14:07+03:00',
        '2026-12-03T12:14:08+03:00',
      ],
      accuracyM: [3.46, 3.46, 3.46, null],
    });
    expect(validateFeatureCollection(collection)).toEqual([]);
  });

  it('starts a new line wherever the walk was interrupted', () => {
    const track = [
      reading(0, 0),
      reading(2, 1),
      reading(30, 60, 1),
      reading(32, 61, 1),
      reading(34, 62, 1),
    ];
    const feature = trackOf(withTrack(FREE, track));

    expect(feature.geometry.type).toBe('MultiLineString');
    if (feature.geometry.type !== 'MultiLineString') return;
    expect(feature.geometry.coordinates.map((line) => line.length)).toEqual([2, 3]);
    expect(feature.properties).toMatchObject({ lineCount: 2, pointCount: 5 });
    expect(validateFeatureCollection(withTrack(FREE, track))).toEqual([]);
  });

  it('leaves out a lone reading that cannot be drawn as a line', () => {
    const track = [reading(0, 0), reading(2, 1), reading(30, 60, 1)];
    const feature = trackOf(withTrack(FREE, track));

    expect(feature.geometry.type).toBe('LineString');
    expect(feature.properties.pointCount).toBe(2);
  });

  it('writes no track for a quad area or a walk with nothing recorded', () => {
    const track = [reading(0, 0), reading(2, 1)];
    expect(withTrack(AREA, track).features.some(isTrackFeature)).toBe(false);
    expect(build([FREE]).features.some(isTrackFeature)).toBe(false);
  });

  it('keeps the numbering of the points', () => {
    const collection = withTrack(FREE, [reading(0, 0), reading(2, 1)]);
    expect(pointProperties(collection).map((p) => [p.part, p.seq])).toEqual([
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
    ]);
  });

  describe('validateFeatureCollection', () => {
    function broken(change: (feature: ReturnType<typeof trackOf>) => void) {
      const collection = withTrack(FREE, [
        reading(0, 0),
        reading(2, 1),
        reading(30, 60, 1),
        reading(32, 61, 1),
      ]);
      change(trackOf(collection));
      return validateFeatureCollection(collection);
    }

    it('catches a position without its time', () => {
      expect(
        broken((feature) => {
          feature.properties.recordedAt.pop();
        }),
      ).toContainEqual({
        path: 'features[1].properties.recordedAt',
        message: 'must match the number of positions',
      });
    });

    it('catches a time without the offset', () => {
      expect(
        broken((feature) => {
          feature.properties.recordedAt[0] = '2026-12-03T09:14:05Z';
        }).map((problem) => problem.path),
      ).toContain('features[1].properties.recordedAt[0]');
    });

    it('catches a single line written as a MultiLineString', () => {
      const problems = broken((feature) => {
        if (feature.geometry.type !== 'MultiLineString') return;
        feature.geometry.coordinates.pop();
      });
      expect(problems.map((problem) => problem.message)).toContain(
        'a single line must be written as a LineString',
      );
    });

    it('catches a line of a single position', () => {
      const problems = broken((feature) => {
        if (feature.geometry.type !== 'MultiLineString') return;
        feature.geometry.coordinates[1]?.pop();
      });
      expect(problems).toContainEqual({
        path: 'features[1].geometry.coordinates[1]',
        message: 'a line needs at least 2 positions',
      });
    });

    it('catches a track that names no area in the file', () => {
      const problems = broken((feature) => {
        feature.properties.areaId = 'elsewhere';
      });
      expect(problems.map((problem) => problem.path)).toContain(
        'features[1].properties.areaId',
      );
    });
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
