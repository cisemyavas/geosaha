import { z } from 'zod';

import { t } from '@/i18n';
import { foldTurkish } from '@/lib/text';

export const AREA_NAME_MAX_LENGTH = 80;

/** "alan 12" → 12, compared case- and accent-insensitively. */
const AUTO_NAME = /^(.+?)\s+(\d+)$/;

/**
 * The name a measurement gets when the name box is left empty: "Alan" and one
 * more than the highest number already in use, so it never repeats the name
 * of an area that still exists.
 */
export function nextAutoName(existingNames: readonly string[]): string {
  const prefix = t.newMeasurement.autoNamePrefix;
  const foldedPrefix = foldTurkish(prefix);

  let highest = 0;
  for (const name of existingNames) {
    const match = AUTO_NAME.exec(foldTurkish(name));
    if (match?.[1] === foldedPrefix) {
      highest = Math.max(highest, Number(match[2]));
    }
  }
  return `${prefix} ${highest + 1}`;
}

/**
 * The rename screen's rule: a saved area always keeps a name. The new
 * measurement screen does not use it, since an empty box there means
 * "number it for me".
 */
export const areaNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, t.newMeasurement.nameRequired)
    .max(AREA_NAME_MAX_LENGTH, t.newMeasurement.nameTooLong),
});

export type AreaNameForm = z.infer<typeof areaNameSchema>;
