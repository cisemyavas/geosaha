import type { Area } from '@/types/domain';

import { saveTrack } from './trackStorage';
import { useAreasStore } from './useAreasStore';
import { areaFromDraft, useDraftStore } from './useDraftStore';

/**
 * Saves the in-progress measurement: the walked track goes to the area's own
 * key, the draft becomes an Area, and the draft slot is freed.
 *
 * The track is written first. If that write fails the promise rejects and the
 * draft is left as it was, so nothing is lost and the save can be retried.
 * Screens call this instead of composing the stores themselves.
 *
 * Saves nothing and returns null while the part being measured has no side:
 * Kaydet waits for it.
 */
export async function saveDraftAsArea(): Promise<Area | null> {
  const { draft } = useDraftStore.getState();
  if (!draft || draft.side === null) return null;

  const area = areaFromDraft(draft, new Date().toISOString());
  if (draft.track.length > 0) {
    await saveTrack(area.id, draft.track);
  }

  useAreasStore.getState().addArea(area);
  useDraftStore.getState().discardDraft();
  return area;
}
