import { areaGeoJsonFileName } from '@/lib/format/filename';
import type { Area } from '@/types/domain';

import { buildAreaCollection, serializeAreaCollection } from './export';
import type { ExportBlocker } from './types';
import { validateAreaCollection, type GeoJsonProblem } from './validate';

/** The file of one saved area, ready to preview, copy, download or share. */
export type ExportFile = {
  /** The area's internal id. */
  id: string;
  /** `6000_ornek-cadde.geojson`. */
  fileName: string;
  /** The whole file. */
  text: string;
  /** Polygons written: one per measured part. */
  polygonCount: number;
  /** Corners across those polygons, each ring's closing repeat not counted. */
  cornerCount: number;
  /** Size of the file on disk, in bytes. */
  byteLength: number;
  /** Non-empty means the writer produced something off-spec. */
  problems: GeoJsonProblem[];
};

/** An area left out of the export, with why. */
export type SkippedArea = {
  id: string;
  name: string;
  blockers: ExportBlocker[];
};

export type ExportPayload = {
  /** One per area that could be written, in the order the areas came in. */
  files: ExportFile[];
  skipped: SkippedArea[];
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
 * One file per area, in the agreed format. An area measured together as
 * several parts is one file with a polygon per part; areas saved apart are
 * files apart.
 *
 * Each file is run through the validator: a file that would open wrong in
 * QGIS is better flagged on the phone than discovered back at the desk.
 */
export function buildExportPayload(areas: readonly Area[]): ExportPayload {
  const files: ExportFile[] = [];
  const skipped: SkippedArea[] = [];

  for (const area of areas) {
    const build = buildAreaCollection(area);
    if (!build.ok) {
      skipped.push({ id: area.id, name: area.name, blockers: build.blockers });
      continue;
    }

    const { collection } = build;
    const text = serializeAreaCollection(collection);
    files.push({
      id: area.id,
      fileName: areaGeoJsonFileName(String(collection.areaId), area.name),
      text,
      polygonCount: collection.features.length,
      cornerCount: collection.features.reduce(
        (total, feature) =>
          total + Math.max(0, (feature.geometry.coordinates[0]?.length ?? 0) - 1),
        0,
      ),
      byteLength: utf8ByteLength(text),
      problems: validateAreaCollection(collection),
    });
  }

  return { files, skipped };
}
