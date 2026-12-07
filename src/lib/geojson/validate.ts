import { COORDINATE_DECIMALS, type Position } from '@/lib/geo/coordinates';

import {
  GEOSAHA_SCHEMA_VERSION,
  isAreaFeature,
  isTrackFeature,
  type AreaGeometry,
  type GeoSahaFeatureCollection,
  type TrackFeature,
  type TrackGeometry,
} from './types';

export type GeoJsonProblem = {
  path: string;
  message: string;
};

const OFFSET_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+03:00$/;

/**
 * Checks an export against RFC 7946 and the rules in the project spec, so a
 * regression in the writer is caught by the test suite rather than by QGIS
 * refusing the file.
 */
export function validateFeatureCollection(
  collection: GeoSahaFeatureCollection,
): GeoJsonProblem[] {
  const problems: GeoJsonProblem[] = [];

  if (collection.type !== 'FeatureCollection') {
    problems.push({ path: 'type', message: 'must be FeatureCollection' });
  }

  if (collection.geosaha.schemaVersion !== GEOSAHA_SCHEMA_VERSION) {
    problems.push({
      path: 'geosaha.schemaVersion',
      message: `must be ${GEOSAHA_SCHEMA_VERSION}`,
    });
  }

  if (!OFFSET_ISO.test(collection.geosaha.exportedAt)) {
    problems.push({
      path: 'geosaha.exportedAt',
      message: 'must be ISO 8601 with a +03:00 offset',
    });
  }

  const areaFeatures = collection.features.filter(
    (feature) => feature.properties.featureType === 'area',
  );

  if (collection.geosaha.areaCount !== areaFeatures.length) {
    problems.push({
      path: 'geosaha.areaCount',
      message: 'must match the number of area features',
    });
  }

  const areaIds = new Set(areaFeatures.map((feature) => feature.id));

  collection.features.forEach((feature, index) => {
    const path = `features[${index}]`;

    if (feature.type !== 'Feature') {
      problems.push({ path: `${path}.type`, message: 'must be Feature' });
    }

    if (typeof feature.id !== 'string' || feature.id.length === 0) {
      problems.push({ path: `${path}.id`, message: 'must be a non-empty id' });
    }

    if (isAreaFeature(feature)) {
      const polygons = polygonsOf(feature.geometry);
      polygons.forEach((polygon, polygonIndex) => {
        const polygonPath =
          feature.geometry.type === 'Polygon'
            ? `${path}.geometry.coordinates`
            : `${path}.geometry.coordinates[${polygonIndex}]`;
        validatePolygonRings(polygon, polygonPath, problems);
      });

      if (feature.geometry.type === 'MultiPolygon' && polygons.length < 2) {
        problems.push({
          path: `${path}.geometry`,
          message: 'a single part must be written as a Polygon',
        });
      }

      if (feature.properties.partCount !== polygons.length) {
        problems.push({
          path: `${path}.properties.partCount`,
          message: 'must match the number of polygons',
        });
      }

      const { startedAt, finishedAt } = feature.properties;
      for (const [key, value] of Object.entries({ startedAt, finishedAt })) {
        if (value !== null && !OFFSET_ISO.test(value)) {
          problems.push({
            path: `${path}.properties.${key}`,
            message: 'must carry a +03:00 offset',
          });
        }
      }

      if (feature.properties.pointCount < 3) {
        problems.push({
          path: `${path}.properties.pointCount`,
          message: 'a polygon needs at least 3 points',
        });
      }
    } else if (isTrackFeature(feature)) {
      validateTrack(feature, path, problems);

      if (!areaIds.has(feature.properties.areaId)) {
        problems.push({
          path: `${path}.properties.areaId`,
          message: 'must name an area in the file',
        });
      }
    } else {
      validatePosition(feature.geometry.coordinates, `${path}.geometry`, problems);

      if (feature.properties.seq < 1) {
        problems.push({
          path: `${path}.properties.seq`,
          message: 'seq starts at 1',
        });
      }

      if (feature.properties.part < 1) {
        problems.push({
          path: `${path}.properties.part`,
          message: 'part starts at 1',
        });
      }

      const { recordedAt } = feature.properties;
      if (recordedAt !== null && !OFFSET_ISO.test(recordedAt)) {
        problems.push({
          path: `${path}.properties.recordedAt`,
          message: 'must carry a +03:00 offset',
        });
      }

      const { edited, originalLatitude, originalLongitude } = feature.properties;
      if (!edited && (originalLatitude !== null || originalLongitude !== null)) {
        problems.push({
          path: `${path}.properties`,
          message: 'an unedited point must not carry an original position',
        });
      }
      if (edited && (originalLatitude === null || originalLongitude === null)) {
        problems.push({
          path: `${path}.properties`,
          message: 'an edited point must carry its original position',
        });
      }
    }
  });

  return problems;
}

/** Each polygon as its list of rings, whichever geometry type holds them. */
function polygonsOf(geometry: AreaGeometry): Position[][][] {
  return geometry.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry.coordinates;
}

/** Each line of a track, whichever geometry type holds them. */
function linesOf(geometry: TrackGeometry): Position[][] {
  return geometry.type === 'LineString'
    ? [geometry.coordinates]
    : geometry.coordinates;
}

/**
 * A track must be drawable and must account for every position: one time and
 * one accuracy each, so nothing recorded is lost on the way into the file.
 */
function validateTrack(
  feature: TrackFeature,
  path: string,
  problems: GeoJsonProblem[],
): void {
  const { geometry, properties } = feature;
  const lines = linesOf(geometry);

  lines.forEach((line, lineIndex) => {
    const linePath =
      geometry.type === 'LineString'
        ? `${path}.geometry.coordinates`
        : `${path}.geometry.coordinates[${lineIndex}]`;
    if (line.length < 2) {
      problems.push({ path: linePath, message: 'a line needs at least 2 positions' });
    }
    line.forEach((position, index) => {
      validatePosition(position, `${linePath}[${index}]`, problems);
    });
  });

  if (geometry.type === 'MultiLineString' && lines.length < 2) {
    problems.push({
      path: `${path}.geometry`,
      message: 'a single line must be written as a LineString',
    });
  }

  if (properties.lineCount !== lines.length) {
    problems.push({
      path: `${path}.properties.lineCount`,
      message: 'must match the number of lines',
    });
  }

  const positions = lines.reduce((total, line) => total + line.length, 0);
  const counts = [
    ['pointCount', properties.pointCount],
    ['recordedAt', properties.recordedAt.length],
    ['accuracyM', properties.accuracyM.length],
  ] as const;
  for (const [key, count] of counts) {
    if (count !== positions) {
      problems.push({
        path: `${path}.properties.${key}`,
        message: 'must match the number of positions',
      });
    }
  }

  properties.recordedAt.forEach((value, index) => {
    if (value !== null && !OFFSET_ISO.test(value)) {
      problems.push({
        path: `${path}.properties.recordedAt[${index}]`,
        message: 'must carry a +03:00 offset',
      });
    }
  });
}

/** `path` points at the polygon's ring list. Only the exterior ring is written. */
function validatePolygonRings(
  rings: Position[][],
  path: string,
  problems: GeoJsonProblem[],
): void {
  const ring = rings[0];

  if (!ring || ring.length < 4) {
    problems.push({
      path: `${path}[0]`,
      message: 'a linear ring needs at least 4 positions',
    });
    return;
  }

  const first = ring[0];
  const last = ring[ring.length - 1];
  if (!first || !last || first[0] !== last[0] || first[1] !== last[1]) {
    problems.push({
      path: `${path}[0]`,
      message: 'the ring must repeat its first position at the end',
    });
  }

  ring.forEach((position, index) => {
    validatePosition(position, `${path}[0][${index}]`, problems);
  });
}

function validatePosition(
  position: Position,
  path: string,
  problems: GeoJsonProblem[],
): void {
  const [longitude, latitude] = position;

  if (typeof longitude !== 'number' || typeof latitude !== 'number') {
    problems.push({ path, message: 'must be [longitude, latitude]' });
    return;
  }

  if (longitude < -180 || longitude > 180) {
    problems.push({ path, message: 'longitude out of range' });
  }
  if (latitude < -90 || latitude > 90) {
    problems.push({ path, message: 'latitude out of range' });
  }

  for (const [name, value] of [
    ['longitude', longitude],
    ['latitude', latitude],
  ] as const) {
    const decimals = String(value).split('.')[1]?.length ?? 0;
    if (decimals > COORDINATE_DECIMALS) {
      problems.push({
        path,
        message: `${name} carries more than ${COORDINATE_DECIMALS} decimals`,
      });
    }
  }
}
