import { View } from 'react-native';
import { Marker, Polygon, Polyline } from 'react-native-maps';

import { t } from '@/i18n';
import type { LatLng, Position } from '@/lib/geo';
import { useTheme } from '@/theme';
import type { MeasureMode, Point } from '@/types/domain';

export type MeasurePolygonProps = {
  points: readonly Point[];
  mode: MeasureMode;
  /** Closed ring with a fill; open polyline while corners are still coming in. */
  closed: boolean;
  /** Self-intersections from validation, drawn in red as the spec requires. */
  intersections?: readonly Position[];
};

/** Fill opacity kept low so the imagery underneath stays readable. */
const QUAD_FILL = 'rgba(47, 111, 222, 0.22)';
const FREE_FILL = 'rgba(30, 158, 90, 0.22)';

/** The measurement in progress: edges, fill and any self-intersection. */
export function MeasurePolygon({
  points,
  mode,
  closed,
  intersections = [],
}: MeasurePolygonProps) {
  const theme = useTheme();
  const stroke = mode === 'quad' ? theme.colors.quadMode : theme.colors.freeMode;
  const coordinates: LatLng[] = points.map((point) => ({
    latitude: point.latitude,
    longitude: point.longitude,
  }));

  return (
    <>
      {closed && coordinates.length >= 3 ? (
        <Polygon
          coordinates={coordinates}
          strokeColor={stroke}
          strokeWidth={4}
          fillColor={mode === 'quad' ? QUAD_FILL : FREE_FILL}
        />
      ) : coordinates.length >= 2 ? (
        <Polyline
          coordinates={coordinates}
          strokeColor={stroke}
          strokeWidth={4}
        />
      ) : null}

      {intersections.map((position, index) => (
        <Marker
          key={`kink-${index}`}
          // GeoJSON positions are [longitude, latitude].
          coordinate={{ latitude: position[1], longitude: position[0] }}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
          accessibilityLabel={t.validation.selfIntersecting}
        >
          <View
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              backgroundColor: theme.colors.dangerStrong,
              borderWidth: 2.5,
              borderColor: '#FFFFFF',
            }}
          />
        </Marker>
      ))}
    </>
  );
}
