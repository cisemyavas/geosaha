import { Directory } from 'expo-file-system';

import { uniqueFileName } from '@/lib/format/filename';

/**
 * The type RFC 7946 registers. On Android it also keeps the `.geojson` name:
 * given a type whose extension differs, such as application/json, the
 * storage provider appends that extension and writes `….geojson.json`.
 */
const MIME_TYPE = 'application/geo+json';

/** What the folder picker rejects with when the surveyor backs out: Android, then iOS. */
const PICKER_CANCELLED: ReadonlySet<string> = new Set([
  'ERR_PICKER_CANCELLED',
  'ERR_FILE_PICKING_CANCELLED',
]);

export type GeoJsonFile = {
  fileName: string;
  text: string;
};

export type SaveResult =
  | { outcome: 'saved'; count: number }
  /** The surveyor closed the folder picker; nothing was written. */
  | { outcome: 'cancelled' };

export function isPickerCancelled(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    PICKER_CANCELLED.has(error.code)
  );
}

/** Lower-cased names already in the folder. */
function namesIn(directory: Directory): Set<string> {
  try {
    return new Set(directory.list().map((entry) => entry.name.toLowerCase()));
  } catch {
    // The files can still be written: Android then numbers a clashing name
    // itself, and on iOS the clash fails the write instead of overwriting.
    return new Set();
  }
}

/**
 * Asks for a folder, then writes every file into it.
 *
 * A name already taken there gets a copy number, `6000_ornek-cadde (1).geojson`,
 * so an earlier download is never overwritten: the same area measured again
 * keeps its ID and name. The folder is asked for every time. Android grants
 * access to the picked folder alone, so no storage permission is needed.
 */
export async function saveGeoJsonFiles(
  files: readonly GeoJsonFile[],
): Promise<SaveResult> {
  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isPickerCancelled(error)) return { outcome: 'cancelled' };
    throw error;
  }

  const taken = namesIn(directory);
  for (const { fileName, text } of files) {
    const name = uniqueFileName(fileName, taken);
    taken.add(name.toLowerCase());

    const file = directory.createFile(name, MIME_TYPE);
    try {
      await file.write(text);
    } catch (error) {
      // An empty file left behind would pass for a finished download.
      try {
        file.delete();
      } catch {
        // The write failure below is the one worth reporting.
      }
      throw error;
    }
  }

  return { outcome: 'saved', count: files.length };
}
