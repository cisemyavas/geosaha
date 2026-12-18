import { booleanClockwise } from '@turf/boolean-clockwise';

import type { Position } from '@/lib/geo/coordinates';

import { FILE_COORDINATE_DECIMALS } from './export';
import type { AreaFeatureCollection, AreaIdValue } from './types';

export type GeoJsonProblem = {
  path: string;
  message: string;
};

type Report = (path: string, message: string) => void;

const SIDES: readonly string[] = ['RL', 'L', 'R'];

/**
 * Checks a file against RFC 7946 and the agreed sample, so a regression in
 * the writer is caught by the test suite rather than by QGIS refusing the
 * file.
 */
export function validateAreaCollection(
  collection: AreaFeatureCollection,
): GeoJsonProblem[] {
  const problems: GeoJsonProblem[] = [];
  const report: Report = (path, message) => problems.push({ path, message });

  if (collection.type !== 'FeatureCollection') {
    report('type', 'must be FeatureCollection');
  }
  if (collection.name.trim() === '') {
    report('name', 'must not be empty');
  }
  if (!isAreaId(collection.areaId)) {
    report('areaId', 'must be a whole number or a non-empty text');
  }
  if (collection.features.length === 0) {
    report('features', 'must hold at least one polygon');
  }

  collection.features.forEach((feature, index) => {
    const path = `features[${index}]`;

    if (feature.type !== 'Feature') {
      report(`${path}.type`, 'must be Feature');
    }

    const keys = Object.keys(feature.properties);
    if (keys.length !== 1 || !SIDES.includes(feature.properties.side)) {
      report(`${path}.properties`, 'must be exactly { side: RL, L or R }');
    }

    if (feature.geometry.type !== 'Polygon') {
      report(`${path}.geometry.type`, 'must be Polygon');
    }

    const rings = feature.geometry.coordinates;
    if (rings.length !== 1) {
      report(`${path}.geometry.coordinates`, 'must hold the outer ring only');
    }
    const [ring] = rings;
    if (ring) validateRing(ring, `${path}.geometry.coordinates[0]`, report);
  });

  return problems;
}

function isAreaId(value: AreaIdValue): boolean {
  return typeof value === 'number'
    ? Number.isSafeInteger(value) && value >= 0
    : value.trim() !== '';
}

function validateRing(
  ring: readonly Position[],
  path: string,
  report: Report,
): void {
  if (ring.length < 4) {
    report(path, 'a linear ring needs at least 4 positions');
    return;
  }

  const first = ring[0];
  const last = ring.at(-1);
  if (!first || !last || first[0] !== last[0] || first[1] !== last[1]) {
    report(path, 'the ring must repeat its first position at the end');
  } else if (booleanClockwise([...ring])) {
    report(path, 'the ring must run counter-clockwise');
  }

  ring.forEach((position, index) => {
    validatePosition(position, `${path}[${index}]`, report);
  });
}

function validatePosition(
  position: Position,
  path: string,
  report: Report,
): void {
  const [longitude, latitude] = position;

  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    report(path, 'must be [longitude, latitude]');
    return;
  }

  if (longitude < -180 || longitude > 180) {
    report(path, 'longitude out of range');
  }
  if (latitude < -90 || latitude > 90) {
    report(path, 'latitude out of range');
  }

  for (const [name, value] of [
    ['longitude', longitude],
    ['latitude', latitude],
  ] as const) {
    const decimals = String(value).split('.')[1]?.length ?? 0;
    if (decimals > FILE_COORDINATE_DECIMALS) {
      report(
        path,
        `${name} carries more than ${FILE_COORDINATE_DECIMALS} decimals`,
      );
    }
  }
}
