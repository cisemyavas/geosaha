import { useEffect, useState } from 'react';

import { loadTrack } from '@/store';
import type { Area, TrackPoint } from '@/types/domain';

const NO_TRACK: readonly TrackPoint[] = [];

/**
 * The walked track of a saved area, read from its own storage key. Empty while
 * it loads, and for areas that have none (quad mode, or measured before the
 * track was kept). Quad areas saved before free mode alone recorded a track
 * may still have one stored; like the export, the map leaves it out.
 */
export function useAreaTrack(
  area: Pick<Area, 'id' | 'mode' | 'trackPointCount'> | null,
): readonly TrackPoint[] {
  const areaId = area?.id ?? null;
  const hasTrack = area?.mode === 'free' && area.trackPointCount > 0;
  const [loaded, setLoaded] = useState<{
    areaId: string;
    track: TrackPoint[];
  } | null>(null);

  useEffect(() => {
    if (areaId === null || !hasTrack) return;
    let cancelled = false;
    void loadTrack(areaId).then((track) => {
      if (!cancelled) setLoaded({ areaId, track });
    });
    return () => {
      cancelled = true;
    };
  }, [areaId, hasTrack]);

  // Keyed by area, so moving between areas never shows the previous track.
  return loaded !== null && loaded.areaId === areaId && hasTrack
    ? loaded.track
    : NO_TRACK;
}
