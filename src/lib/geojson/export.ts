import { booleanClockwise } from '@turf/boolean-clockwise';

import { toClosedRing, type LatLng, type Position } from '@/lib/geo/coordinates';
import type { Area, Side } from '@/types/domain';

import type {
  AreaFeatureCollection,
  AreaIdValue,
  ExportBlocker,
  SideFeature,
} from './types';

/** Decimals of every coordinate in the file, as in the agreed sample: about 10 cm. */
export const FILE_COORDINATE_DECIMALS = 6;

const SCALE = 10 ** FILE_COORDINATE_DECIMALS;

/** Rounds to the file's precision. */
export function roundFileCoordinate(value: number): number {
  // Adding zero turns -0 into 0, which reads back from the file as 0.
  return Math.round(value * SCALE) / SCALE + 0;
}

function toFilePosition(point: LatLng): Position {
  return [
    roundFileCoordinate(point.longitude),
    roundFileCoordinate(point.latitude),
  ];
}

/**
 * RFC 7946 wants exterior rings counter-clockwise, and the agreed sample has
 * them so. Reversing keeps the first position first.
 */
export function toCounterClockwiseRing(ring: readonly Position[]): Position[] {
  if (ring.length < 4) return [...ring];
  return booleanClockwise([...ring]) ? [...ring].reverse() : [...ring];
}

/** Digits alone, without a leading zero: what a JSON number carries unchanged. */
const WHOLE_NUMBER = /^(?:0|[1-9][0-9]*)$/;

/** The ID as the file writes it: see {@link AreaIdValue}. */
export function areaIdValue(externalId: string): AreaIdValue {
  const id = externalId.trim();
  return WHOLE_NUMBER.test(id) && Number.isSafeInteger(Number(id))
    ? Number(id)
    : id;
}

export type AreaBuild =
  | { ok: true; collection: AreaFeatureCollection }
  | { ok: false; blockers: ExportBlocker[] };

function sideFeature(side: Side, ring: Position[]): SideFeature {
  return {
    type: 'Feature',
    properties: { side },
    geometry: { type: 'Polygon', coordinates: [ring] },
  };
}

/**
 * Builds the file of one saved area: one Polygon per part, in the order they
 * were measured, each with the side picked for it. Each ring starts at the
 * part's first corner, is closed, and runs counter-clockwise.
 *
 * A part too small to outline is left out rather than written broken. An
 * area without an ID, or with a part that has no side, cannot be written in
 * this format at all: it was measured before the app asked for them.
 */
export function buildAreaCollection(area: Area): AreaBuild {
  const areaId = area.externalId?.trim() ?? '';
  const outlined = area.parts
    .map((part) => ({
      side: part.side,
      ring: toCounterClockwiseRing(toClosedRing(part.points, toFilePosition)),
    }))
    .filter(({ ring }) => ring.length > 0);
  const features = outlined.flatMap(({ side, ring }) =>
    side === null ? [] : [sideFeature(side, ring)],
  );

  const blockers: ExportBlocker[] = [];
  if (areaId === '') blockers.push('noAreaId');
  if (features.length < outlined.length) blockers.push('noSide');
  if (outlined.length === 0) blockers.push('noShape');
  if (blockers.length > 0) return { ok: false, blockers };

  return {
    ok: true,
    collection: {
      type: 'FeatureCollection',
      name: area.name,
      areaId: areaIdValue(areaId),
      features,
    },
  };
}

/** Six decimals even when they end in zeros: `28.977000`, as in the sample. */
function formatFileCoordinate(value: number): string {
  return roundFileCoordinate(value).toFixed(FILE_COORDINATE_DECIMALS);
}

/** Puts `depth` two-space steps in front of every line. */
function indented(lines: readonly string[], depth: number): string[] {
  const indent = '  '.repeat(depth);
  return lines.map((line) => indent + line);
}

/** Joins blocks of lines into one list, a comma after every block but the last. */
function commaSeparated(blocks: readonly string[][]): string[] {
  return blocks.flatMap((lines, index) =>
    index === blocks.length - 1
      ? lines
      : [...lines.slice(0, -1), `${lines.at(-1) ?? ''},`],
  );
}

function ringLines(ring: readonly Position[]): string[] {
  const positions = ring.map(([longitude, latitude]) => [
    `[${formatFileCoordinate(longitude)}, ${formatFileCoordinate(latitude)}]`,
  ]);
  return ['[', ...indented(commaSeparated(positions), 1), ']'];
}

function featureLines(feature: SideFeature): string[] {
  return [
    '{',
    '  "type": "Feature",',
    '  "properties": {',
    `    "side": ${JSON.stringify(feature.properties.side)}`,
    '  },',
    '  "geometry": {',
    '    "type": "Polygon",',
    '    "coordinates": [',
    ...indented(commaSeparated(feature.geometry.coordinates.map(ringLines)), 3),
    '    ]',
    '  }',
    '}',
  ];
}

/**
 * Writes the file laid out exactly as the agreed sample: two-space indents,
 * one `[longitude, latitude]` pair per line, six decimals per coordinate.
 * JSON.stringify cannot do the last two: it spreads each pair over four
 * lines and prints 28.977000 as 28.977.
 */
export function serializeAreaCollection(
  collection: AreaFeatureCollection,
): string {
  return [
    '{',
    '  "type": "FeatureCollection",',
    `  "name": ${JSON.stringify(collection.name)},`,
    `  "areaId": ${JSON.stringify(collection.areaId)},`,
    '  "features": [',
    ...indented(commaSeparated(collection.features.map(featureLines)), 2),
    '  ]',
    '}',
  ].join('\n');
}
