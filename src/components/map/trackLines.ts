import { distanceM, type LatLng } from '@/lib/geo';
import type { TrackPoint } from '@/types/domain';

/**
 * Trail points farther apart than this have readings missing between them,
 * in metres. The trail keeps a point every two metres or so, so a longer
 * step means weak or jumping readings were skipped there.
 */
export const TRACK_GAP_M = 8;

export type TrackLine = {
  /** Stable while the walk grows, so the map does not redraw old lines. */
  key: string;
  coordinates: LatLng[];
  /** Ground nobody recorded: drawn dashed, never as walked boundary. */
  gap: boolean;
};

function toLatLng(point: TrackPoint): LatLng {
  return { latitude: point.latitude, longitude: point.longitude };
}

/**
 * Splits the trail into the stretches that were recorded and the gaps
 * between them. A gap is where the walk was paused or the app was left, which
 * starts a new segment, or where weak readings were skipped. A gap is kept as
 * a line of its own, so the map can show it rather than hide it.
 */
export function trackLines(track: readonly TrackPoint[]): TrackLine[] {
  const lines: TrackLine[] = [];
  let run: LatLng[] = [];
  let runStart = 0;
  let previous: TrackPoint | null = null;

  const closeRun = () => {
    if (run.length >= 2) {
      lines.push({ key: `walk-${runStart}`, coordinates: run, gap: false });
    }
  };

  track.forEach((point, index) => {
    if (
      previous &&
      (previous.segment !== point.segment ||
        distanceM(previous, point) > TRACK_GAP_M)
    ) {
      closeRun();
      lines.push({
        key: `gap-${index}`,
        coordinates: [toLatLng(previous), toLatLng(point)],
        gap: true,
      });
      run = [];
      runStart = index;
    }
    run.push(toLatLng(point));
    previous = point;
  });
  closeRun();

  return lines;
}
