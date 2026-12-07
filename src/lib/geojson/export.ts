import { booleanClockwise } from '@turf/boolean-clockwise';

import { toClosedRing, toPosition, type Position } from '@/lib/geo/coordinates';
import { allPoints, medianAccuracyM } from '@/lib/geo/measure';
import { toOffsetIso } from '@/lib/format/date';
import { tr } from '@/i18n/tr';
import type { Area, AreaPart, Point, TrackPoint } from '@/types/domain';

import {
  GEOSAHA_SCHEMA_VERSION,
  type AreaFeature,
  type AreaGeometry,
  type GeoSahaFeature,
  type GeoSahaFeatureCollection,
  type PointFeature,
  type TrackFeature,
} from './types';

/** Walked tracks by area id, as read from each area's own storage key. */
export type TrackMap = ReadonlyMap<string, readonly TrackPoint[]>;

const NO_TRACKS: TrackMap = new Map();

/**
 * RFC 7946 wants exterior rings counter-clockwise. Readers such as QGIS cope
 * either way, but writing it correctly keeps the file standards-clean.
 */
export function toCounterClockwiseRing(ring: readonly Position[]): Position[] {
  if (ring.length < 4) return [...ring];
  return booleanClockwise([...ring]) ? [...ring].reverse() : [...ring];
}

/** A part that can be written, with its ring already closed and oriented. */
type WritablePart = { part: AreaPart; ring: Position[] };

/** Parts that cannot form a ring are left out rather than written broken. */
function writableParts(area: Area): WritablePart[] {
  return area.parts
    .map((part) => ({
      part,
      ring: toCounterClockwiseRing(toClosedRing(part.points)),
    }))
    .filter((entry) => entry.ring.length > 0);
}

function areaGeometry(parts: readonly WritablePart[]): AreaGeometry {
  const [only] = parts;
  return parts.length === 1 && only
    ? { type: 'Polygon', coordinates: [only.ring] }
    : { type: 'MultiPolygon', coordinates: parts.map(({ ring }) => [ring]) };
}

function buildAreaFeature(
  area: Area,
  parts: readonly WritablePart[],
): AreaFeature {
  const points = allPoints({ parts: parts.map(({ part }) => part) });
  const avgAccuracyM = medianAccuracyM(points);

  return {
    type: 'Feature',
    id: area.id,
    geometry: areaGeometry(parts),
    properties: {
      featureType: 'area',
      name: area.name,
      mode: area.mode,
      modeLabel: tr.mode[area.mode],
      partCount: parts.length,
      pointCount: points.length,
      avgAccuracyM: avgAccuracyM === null ? null : round(avgAccuracyM, 2),
      startedAt: toOffsetIso(area.startedAt),
      finishedAt: toOffsetIso(area.finishedAt),
      durationSec: area.activeDurationSec,
    },
  };
}

function buildPointFeature(
  area: Area,
  point: Point,
  part: number,
  seq: number,
): PointFeature {
  return {
    type: 'Feature',
    id: point.id,
    geometry: { type: 'Point', coordinates: toPosition(point) },
    properties: {
      featureType: 'point',
      areaId: area.id,
      areaName: area.name,
      part,
      seq,
      role: point.role,
      roleLabel: tr.pointRole[point.role],
      recordedAt: toOffsetIso(point.capturedAt),
      accuracyM: point.accuracyM === null ? null : round(point.accuracyM, 2),
      sampleCount: point.sampleCount,
      edited: point.edited,
      originalLatitude: point.originalLatitude,
      originalLongitude: point.originalLongitude,
    },
  };
}

/**
 * The track split where it was interrupted: every pause and every trip out
 * of the app starts a new segment. A stretch of a single reading cannot be
 * drawn as a line and is left out.
 */
function trackStretches(track: readonly TrackPoint[]): TrackPoint[][] {
  const stretches: TrackPoint[][] = [];
  for (const reading of track) {
    const current = stretches.at(-1);
    if (current && current[0]?.segment === reading.segment) {
      current.push(reading);
    } else {
      stretches.push([reading]);
    }
  }
  return stretches.filter((stretch) => stretch.length >= 2);
}

/**
 * The whole walked track of a free-mode area, every recorded reading in the
 * order it was taken. Null when nothing drawable was recorded.
 */
function buildTrackFeature(
  area: Area,
  track: readonly TrackPoint[],
): TrackFeature | null {
  const stretches = trackStretches(track);
  const [only] = stretches;
  if (!only) return null;

  const readings = stretches.flat();
  return {
    type: 'Feature',
    id: `${area.id}-track`,
    geometry:
      stretches.length === 1
        ? { type: 'LineString', coordinates: only.map(toPosition) }
        : {
            type: 'MultiLineString',
            coordinates: stretches.map((stretch) => stretch.map(toPosition)),
          },
    properties: {
      featureType: 'track',
      areaId: area.id,
      areaName: area.name,
      lineCount: stretches.length,
      pointCount: readings.length,
      recordedAt: readings.map((reading) => toOffsetIso(reading.recordedAt)),
      accuracyM: readings.map((reading) =>
        reading.accuracyM === null ? null : round(reading.accuracyM, 2),
      ),
    },
  };
}

/**
 * Builds the export: one area feature per record — a Polygon, or a
 * MultiPolygon for a region of several parts — then the walked track of a
 * free-mode area, then one Point per vertex. Points carry their `part` and
 * their `seq` within it, both starting at 1.
 *
 * Only saved areas go in, never drafts. Areas and parts that cannot form a
 * ring are skipped rather than emitted broken. Area, perimeter and walked
 * length are not written: GIS tools compute them from the geometry.
 */
export function buildFeatureCollection(
  areas: readonly Area[],
  exportedAtIsoUtc: string = new Date().toISOString(),
  tracks: TrackMap = NO_TRACKS,
): GeoSahaFeatureCollection {
  const features: GeoSahaFeature[] = [];
  let areaCount = 0;

  for (const area of areas) {
    const parts = writableParts(area);
    if (parts.length === 0) continue;

    areaCount += 1;
    features.push(buildAreaFeature(area, parts));

    const track = area.mode === 'free' ? tracks.get(area.id) : undefined;
    const trackFeature = track ? buildTrackFeature(area, track) : null;
    if (trackFeature) features.push(trackFeature);

    parts.forEach(({ part }, partIndex) => {
      part.points.forEach((point, pointIndex) => {
        features.push(
          buildPointFeature(area, point, partIndex + 1, pointIndex + 1),
        );
      });
    });
  }

  return {
    type: 'FeatureCollection',
    geosaha: {
      schemaVersion: GEOSAHA_SCHEMA_VERSION,
      exportedAt: toOffsetIso(exportedAtIsoUtc) ?? exportedAtIsoUtc,
      areaCount,
    },
    features,
  };
}

/** Pretty-printed, because the file is read by people as well as by QGIS. */
export function serializeFeatureCollection(
  collection: GeoSahaFeatureCollection,
): string {
  return JSON.stringify(collection, null, 2);
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
