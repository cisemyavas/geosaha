/**
 * Every key the app stores data under.
 *
 * Named here rather than inline in each store, so tests and any future
 * maintenance code use the same strings as the stores that write them.
 */
export const STORAGE_KEYS = {
  areas: 'geosaha-areas',
  draft: 'geosaha-draft',
  settings: 'geosaha-settings',
  /**
   * Raw copies of the version 1 records, written once before the upgrade to
   * version 2 replaces them. Nothing reads them; they exist so the data can be
   * recovered by hand if the upgrade turns out to be wrong.
   */
  areasBackupV1: 'geosaha-areas-v1-backup',
  draftBackupV1: 'geosaha-draft-v1-backup',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

const TRACK_KEY_PREFIX = 'geosaha-track-';

/** Each saved area keeps its walked track under its own key. */
export function trackStorageKey(areaId: string): string {
  return TRACK_KEY_PREFIX + areaId;
}
