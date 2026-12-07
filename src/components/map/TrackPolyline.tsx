import { memo, useMemo } from 'react';
import { Polyline } from 'react-native-maps';

import type { TrackPoint } from '@/types/domain';

import { trackLines } from './trackLines';

export type TrackPolylineProps = {
  track: readonly TrackPoint[];
};

/** The walked trail, in the spec's accent colour. */
const TRACK_COLOR = '#F2A93B';

/** Dash and space lengths of an unrecorded stretch, in screen points. */
const GAP_DASH = [10, 8];

/**
 * Draws the trail: recorded stretches solid, and the ground between them
 * dashed. A pause, a trip out of the app or a run of weak readings leaves
 * such a gap; a solid line across it would read as walked boundary, and
 * leaving it out would hide that something is missing.
 */
export const TrackPolyline = memo(function TrackPolyline({
  track,
}: TrackPolylineProps) {
  const lines = useMemo(() => trackLines(track), [track]);

  return (
    <>
      {lines.map((line) => (
        <Polyline
          key={line.key}
          coordinates={line.coordinates}
          strokeColor={TRACK_COLOR}
          strokeWidth={line.gap ? 3 : 5}
          lineDashPattern={line.gap ? GAP_DASH : undefined}
        />
      ))}
    </>
  );
});
