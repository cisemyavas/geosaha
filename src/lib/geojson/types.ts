import type { Position } from '@/lib/geo/coordinates';

/**
 * 3: place fields, surveyor and the computed totals (area, perimeter, walked
 * length) left the file; areas may be MultiPolygons and points name their part.
 * 4: a free-mode area brings its whole walked track, as a line feature.
 */
export const GEOSAHA_SCHEMA_VERSION = 4;

export type AreaFeatureProperties = {
  featureType: 'area';
  name: string;
  mode: 'quad' | 'free';
  modeLabel: string;
  /** Polygons in the geometry; above 1 it is a MultiPolygon. */
  partCount: number;
  pointCount: number;
  avgAccuracyM: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationSec: number;
};

export type PointFeatureProperties = {
  featureType: 'point';
  areaId: string;
  areaName: string;
  /** 1-based polygon the point belongs to, in geometry order. */
  part: number;
  /** 1-based position in its polygon's ring. */
  seq: number;
  role: 'corner' | 'start' | 'pin' | 'track';
  roleLabel: string;
  recordedAt: string | null;
  accuracyM: number | null;
  sampleCount: number;
  edited: boolean;
  originalLatitude: number | null;
  originalLongitude: number | null;
};

/**
 * The walked track of a free-mode area. The per-position arrays run in the
 * order of the coordinates, the lines one after another.
 */
export type TrackFeatureProperties = {
  featureType: 'track';
  areaId: string;
  areaName: string;
  /** Lines in the geometry; above 1 it is a MultiLineString. */
  lineCount: number;
  /** Positions across every line. */
  pointCount: number;
  recordedAt: (string | null)[];
  accuracyM: (number | null)[];
};

/** A single parcel is a Polygon; a region of several is a MultiPolygon. */
export type AreaGeometry =
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] };

/**
 * One line per stretch recorded without a break. Pausing or leaving the app
 * starts a new one, so nothing is drawn across ground that was not recorded.
 */
export type TrackGeometry =
  | { type: 'LineString'; coordinates: Position[] }
  | { type: 'MultiLineString'; coordinates: Position[][] };

export type AreaFeature = {
  type: 'Feature';
  id: string;
  geometry: AreaGeometry;
  properties: AreaFeatureProperties;
};

export type TrackFeature = {
  type: 'Feature';
  id: string;
  geometry: TrackGeometry;
  properties: TrackFeatureProperties;
};

export type PointFeature = {
  type: 'Feature';
  id: string;
  geometry: { type: 'Point'; coordinates: Position };
  properties: PointFeatureProperties;
};

export type GeoSahaFeature = AreaFeature | TrackFeature | PointFeature;

export type GeoSahaMeta = {
  schemaVersion: number;
  exportedAt: string;
  areaCount: number;
};

export type GeoSahaFeatureCollection = {
  type: 'FeatureCollection';
  geosaha: GeoSahaMeta;
  features: GeoSahaFeature[];
};

/**
 * The discriminant sits on `properties.featureType`, one level down, which
 * narrows that path but not the sibling `geometry`. These guards narrow the
 * whole feature.
 */
export function isAreaFeature(feature: GeoSahaFeature): feature is AreaFeature {
  return feature.properties.featureType === 'area';
}

export function isTrackFeature(
  feature: GeoSahaFeature,
): feature is TrackFeature {
  return feature.properties.featureType === 'track';
}

export function isPointFeature(
  feature: GeoSahaFeature,
): feature is PointFeature {
  return feature.properties.featureType === 'point';
}
