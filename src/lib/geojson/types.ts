import type { Position } from '@/lib/geo/coordinates';
import type { Side } from '@/types/domain';

/**
 * The area ID as the file carries it. Digits alone, without a leading zero,
 * make a number, as in the agreed sample (`"areaId": 6000`). Anything else
 * stays the text the surveyor typed, so "0600" keeps its zero.
 */
export type AreaIdValue = number | string;

/** One measured part: its outline and the side picked for it, nothing else. */
export type SideFeature = {
  type: 'Feature';
  properties: { side: Side };
  geometry: { type: 'Polygon'; coordinates: Position[][] };
};

/**
 * One saved area in exactly the agreed shape: its name and ID, then one
 * Polygon per measured part. Times, accuracies, the walked track and the
 * internal id stay on the phone.
 */
export type AreaFeatureCollection = {
  type: 'FeatureCollection';
  name: string;
  areaId: AreaIdValue;
  features: SideFeature[];
};

/** Why an area cannot be written in the agreed format. */
export type ExportBlocker =
  /** Measured before the app asked for an ID. */
  | 'noAreaId'
  /** Has a part measured before the app asked for its side. */
  | 'noSide'
  /** No part has the three points an outline needs. */
  | 'noShape';
