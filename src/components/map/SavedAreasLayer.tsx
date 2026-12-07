import { View } from 'react-native';
import { Marker, Polygon } from 'react-native-maps';

import { Text } from '@/components/ui';
import { allPoints, centroid } from '@/lib/geo';
import { useTheme } from '@/theme';
import type { Area } from '@/types/domain';

/** Above this many saved areas the map stops drawing them, to stay smooth. */
export const MAX_DRAWN_AREAS = 60;

export type SavedAreasLayerProps = {
  areas: readonly Area[];
  selectedId: string | null;
  onSelect: (area: Area) => void;
};

/**
 * Saved areas as faint outlines, so they give context without competing with
 * the measurement in progress. The selected one is drawn solid.
 */
export function SavedAreasLayer({
  areas,
  selectedId,
  onSelect,
}: SavedAreasLayerProps) {
  const theme = useTheme();
  const drawn = areas
    .slice(0, MAX_DRAWN_AREAS)
    .map((area) => ({
      area,
      // A part needs 3 points to enclose anything.
      parts: area.parts.filter((part) => part.points.length >= 3),
    }))
    .filter((entry) => entry.parts.length > 0);

  return (
    <>
      {drawn.map(({ area, parts }) => {
        const selected = area.id === selectedId;

        return parts.map((part) => (
          <Polygon
            key={part.id}
            coordinates={part.points}
            tappable
            onPress={() => onSelect(area)}
            strokeColor={selected ? theme.colors.primary : theme.colors.accent}
            strokeWidth={selected ? 4 : 2.5}
            fillColor={
              selected ? 'rgba(14, 124, 102, 0.28)' : 'rgba(242, 169, 59, 0.16)'
            }
          />
        ));
      })}

      {/* A centroid pin gives each record a dependable tap target: a thin
          outline alone is nearly impossible to hit with a thumb. A region
          gets one pin, in the middle of all its parts. */}
      {drawn.map(({ area, parts }) => {
        const centre = centroid(allPoints({ parts }));

        return (
          <Marker
            key={`${area.id}-label`}
            coordinate={centre}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            onPress={() => onSelect(area)}
            accessibilityLabel={area.name}
          >
            <View
              style={{
                maxWidth: 160,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: theme.spacing.sm,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.surface,
                borderWidth: 1.5,
                borderColor:
                  area.id === selectedId
                    ? theme.colors.primary
                    : theme.colors.borderStrong,
                ...theme.elevation.card,
              }}
            >
              <Text variant="label" numberOfLines={1}>
                {area.name}
              </Text>
            </View>
          </Marker>
        );
      })}
    </>
  );
}
