import { foldTurkish } from '@/lib/text';
import type { Area } from '@/types/domain';

/** Room for any code a surveyor is handed, without a runaway paste. */
export const AREA_ID_MAX_LENGTH = 40;

/**
 * A saved area that already has this ID, ignoring case, Turkish letters and
 * surrounding spaces; the newest first, as the store keeps them.
 *
 * A used ID does not block a new measurement, since the same area may be
 * measured again: the surveyor is only warned, in case it was a typo.
 */
export function findAreaWithId(
  areas: readonly Area[],
  externalId: string,
): Area | undefined {
  const wanted = foldTurkish(externalId);
  if (wanted === '') return undefined;

  return areas.find(
    (area) =>
      typeof area.externalId === 'string' &&
      foldTurkish(area.externalId) === wanted,
  );
}
