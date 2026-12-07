import { View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Text } from '@/components/ui';
import { accuracyLevel } from '@/features/location';
import { t } from '@/i18n';
import { formatAccuracy } from '@/lib/format';
import type { Point } from '@/types/domain';

import {
  MARKER_BODY,
  MARKER_LABEL,
  MARKER_OUTLINE,
  MARKER_RING,
  MARKER_RING_WIDTH,
  MARKER_SIZE,
} from './markerStyle';

export type PointMarkersProps = {
  points: readonly Point[];
  accuracyThresholdM: number;
  /** Review phase: the surveyor can drag a point to correct it. */
  draggable?: boolean;
  onMove?: (pointId: string, latitude: number, longitude: number) => void;
};

/**
 * Numbered polygon vertices. The number gives the marking order, the ring
 * gives the GPS accuracy, and the accessibility label says both in words.
 */
export function PointMarkers({
  points,
  accuracyThresholdM,
  draggable = false,
  onMove,
}: PointMarkersProps) {
  return (
    <>
      {points.map((point, index) => {
        const level = accuracyLevel(point.accuracyM, accuracyThresholdM);
        const ring = MARKER_RING[level];

        return (
          <Marker
            // The level is in the key so a colour change remounts the view:
            // tracksViewChanges is off for performance, so the native marker
            // would otherwise keep its first bitmap.
            key={`${point.id}-${level}-${draggable ? 'drag' : 'fixed'}`}
            identifier={point.id}
            coordinate={{ latitude: point.latitude, longitude: point.longitude }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            draggable={draggable}
            onDragEnd={(event) =>
              onMove?.(
                point.id,
                event.nativeEvent.coordinate.latitude,
                event.nativeEvent.coordinate.longitude,
              )
            }
            accessibilityLabel={`${t.pointRole[point.role]} ${index + 1}, ±${formatAccuracy(point.accuracyM)} ${t.units.meter}`}
          >
            <View
              style={{
                width: MARKER_SIZE,
                height: MARKER_SIZE,
                borderRadius: MARKER_SIZE / 2,
                backgroundColor: MARKER_BODY,
                borderWidth: MARKER_RING_WIDTH,
                borderColor: ring,
                alignItems: 'center',
                justifyContent: 'center',
                // The outline is drawn as a shadow so it does not eat into the
                // ring's width, which is what signals the accuracy.
                shadowColor: MARKER_OUTLINE,
                shadowOpacity: 1,
                shadowRadius: 2,
                shadowOffset: { width: 0, height: 1 },
                elevation: 4,
              }}
            >
              <Text variant="label" numeric style={{ color: MARKER_LABEL }}>
                {String(index + 1)}
              </Text>
            </View>
          </Marker>
        );
      })}
    </>
  );
}
