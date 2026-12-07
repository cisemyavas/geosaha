import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

/**
 * Android share targets filter on the MIME type. `application/geo+json` is
 * the type RFC 7946 registers, but few apps declare the `+json` suffix, so
 * handing it over would empty the share sheet. `application/json` is matched
 * far more widely and the `.geojson` extension still tells QGIS what it is.
 */
const ANDROID_MIME_TYPE = 'application/json';

export type ShareResult =
  /** The share sheet opened. Whether the surveyor sent it is not reported. */
  | { outcome: 'shared'; uri: string }
  /** No share sheet on this device; the file is written and the path given. */
  | { outcome: 'unavailable'; uri: string };

/**
 * Writes the export into the cache directory and opens the share sheet.
 *
 * The cache is the right home for it: the file is a disposable copy made for
 * WhatsApp, e-mail or Drive, and the measurements themselves live in the
 * store. The system may reclaim it afterwards, which is fine.
 */
export async function shareGeoJsonFile(
  fileName: string,
  text: string,
  dialogTitle: string,
): Promise<ShareResult> {
  const file = new File(Paths.cache, fileName);

  // overwrite: exporting the same area twice lands on the same name, and a
  // stale copy would be shared instead of the fresh one. create() throws
  // without it.
  file.create({ overwrite: true });
  await file.write(text);

  if (!(await Sharing.isAvailableAsync())) {
    return { outcome: 'unavailable', uri: file.uri };
  }

  // iOS gets no options: there, `mimeType` and `UTI` decide the file
  // extension, and either would rename the file away from `.geojson`.
  await Sharing.shareAsync(
    file.uri,
    Platform.OS === 'android'
      ? { mimeType: ANDROID_MIME_TYPE, dialogTitle }
      : {},
  );

  return { outcome: 'shared', uri: file.uri };
}
