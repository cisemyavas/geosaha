import { areaFileName, collectionFileName } from '@/lib/format/filename';
import type { Area } from '@/types/domain';

import {
  buildFeatureCollection,
  serializeFeatureCollection,
  type TrackMap,
} from './export';
import {
  isAreaFeature,
  isPointFeature,
  isTrackFeature,
  type GeoSahaFeatureCollection,
} from './types';
import { validateFeatureCollection, type GeoJsonProblem } from './validate';

export type ExportPayload = {
  /** `kuzey-otopark-alani_20261203-1223.geojson` or `geosaha_5-alan_…`. */
  fileName: string;
  /** The whole file, pretty-printed. */
  text: string;
  /** Areas actually written. An area that cannot form a ring is skipped. */
  areaCount: number;
  /** Point features written across every area: the polygon vertices. */
  pointCount: number;
  /** Positions of the walked tracks written across every area. */
  trackPointCount: number;
  /** Size of the file on disk, in bytes. */
  byteLength: number;
  /** Non-empty means the writer produced something off-spec. */
  problems: GeoJsonProblem[];
};

/**
 * UTF-8 size of a string.
 *
 * Counted by hand because the preview has to state the file size before the
 * file is written, and Hermes has no TextEncoder. Iterating with `for…of`
 * walks code points, so an emoji is counted once as four bytes rather than
 * twice as three.
 */
export function utf8ByteLength(text: string): number {
  let bytes = 0;

  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code < 0x10000) bytes += 3;
    else bytes += 4;
  }

  return bytes;
}

/**
 * Free-mode areas that recorded a walk but reach the file without it, for
 * instance because its storage key could not be read.
 */
function missingTracks(
  areas: readonly Area[],
  collection: GeoSahaFeatureCollection,
): GeoJsonProblem[] {
  const withTrack = new Set(
    collection.features.flatMap((feature) =>
      isTrackFeature(feature) ? [feature.properties.areaId] : [],
    ),
  );
  const recorded = new Set(
    areas
      .filter((area) => area.mode === 'free' && area.trackPointCount > 0)
      .map((area) => area.id),
  );

  const problems: GeoJsonProblem[] = [];
  collection.features.forEach((feature, index) => {
    if (
      isAreaFeature(feature) &&
      recorded.has(feature.id) &&
      !withTrack.has(feature.id)
    ) {
      problems.push({
        path: `features[${index}]`,
        message: 'the walked track of this area is missing from the file',
      });
    }
  });
  return problems;
}

/**
 * Everything needed to preview, copy and write one export file.
 *
 * A single area is named after itself and stamped with the moment it was
 * finished, so re-exporting the same area tomorrow produces the same file
 * name. A multi-area file is stamped with the export time instead, because
 * there is no single measurement it belongs to.
 *
 * The result is run through the validator: a file that would open wrong in
 * QGIS is better flagged on the phone than discovered back at the desk. So is a
 * walked track that could not be read.
 */
export function buildExportPayload(
  areas: readonly Area[],
  nowIsoUtc: string,
  tracks?: TrackMap,
): ExportPayload {
  const collection = buildFeatureCollection(areas, nowIsoUtc, tracks);
  const text = serializeFeatureCollection(collection);

  const areaCount = collection.geosaha.areaCount;
  const single = areas.length === 1 ? areas[0] : undefined;

  const fileName =
    single && areaCount === 1
      ? areaFileName(single.name, single.finishedAt)
      : collectionFileName(areaCount, nowIsoUtc);

  return {
    fileName,
    text,
    areaCount,
    pointCount: collection.features.filter(isPointFeature).length,
    trackPointCount: collection.features
      .filter(isTrackFeature)
      .reduce((total, feature) => total + feature.properties.pointCount, 0),
    byteLength: utf8ByteLength(text),
    problems: [
      ...validateFeatureCollection(collection),
      ...missingTracks(areas, collection),
    ],
  };
}
