import { Pencil } from 'lucide-react-native';
import { Platform, Pressable, View } from 'react-native';

import { Column, Row, Text } from '@/components/ui';
import { accuracyLevel } from '@/features/location';
import { t } from '@/i18n';
import { formatAccuracy, formatCoordinate, formatTime } from '@/lib/format';
import { useTheme } from '@/theme';
import type { Point } from '@/types/domain';

export type PointsTableProps = {
  points: readonly Point[];
  accuracyThresholdM: number;
  /** Long press copies the coordinate. */
  onCopy: (point: Point) => void;
};

/**
 * Every vertex with its number, role, time, accuracy and coordinate. No
 * lengths: the design review of 2026-12-04 took measured figures off the
 * screens, edge lengths included.
 *
 * Laid out as two lines per point rather than a wide grid: a grid needs
 * horizontal scrolling on a phone, which makes the table unusable one-handed
 * in the field.
 */
export function PointsTable({
  points,
  accuracyThresholdM,
  onCopy,
}: PointsTableProps) {
  const theme = useTheme();

  return (
    <Column gap="xs">
      {points.map((point, index) => {
        const level = accuracyLevel(point.accuracyM, accuracyThresholdM);

        return (
          <Pressable
            key={point.id}
            accessibilityRole="button"
            accessibilityLabel={`${t.pointRole[point.role]} ${index + 1}, ${formatCoordinate(point.latitude, point.longitude)}`}
            accessibilityHint={t.detail.copyHint}
            onLongPress={() => onCopy(point)}
            android_ripple={{ color: theme.colors.primarySoft }}
            style={({ pressed }) => [
              {
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radius.input,
                borderWidth: 1,
                borderColor: theme.colors.border,
                paddingVertical: theme.spacing.md,
                paddingHorizontal: theme.spacing.lg,
                overflow: 'hidden',
                opacity: pressed && Platform.OS !== 'android' ? 0.85 : 1,
              },
            ]}
          >
            <Row gap="md" align="center">
              <View
                style={{
                  minWidth: 26,
                  height: 26,
                  borderRadius: 13,
                  paddingHorizontal: 4,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.colors.surfaceSunken,
                }}
              >
                <Text variant="label" numeric>
                  {String(index + 1)}
                </Text>
              </View>

              <Text variant="callout" style={{ flex: 1 }} numberOfLines={1}>
                {t.pointRole[point.role]}
              </Text>

              {point.edited ? (
                <Pencil
                  size={15}
                  strokeWidth={2.4}
                  color={theme.colors.accentText}
                />
              ) : null}

              <Text variant="caption" color="textMuted" numeric>
                {formatTime(point.capturedAt)}
              </Text>

              <Text
                variant="caption"
                numeric
                color={
                  level === 'poor'
                    ? 'dangerText'
                    : level === 'fair'
                      ? 'warningText'
                      : 'successText'
                }
              >
                {`±${formatAccuracy(point.accuracyM)}`}
              </Text>
            </Row>

            <Text
              variant="caption"
              color="textMuted"
              numeric
              style={{ marginTop: 4 }}
            >
              {formatCoordinate(point.latitude, point.longitude)}
            </Text>

            {/* A corrected point shows where the GPS actually put it, so the
                record never hides that the position was moved by hand. */}
            {point.edited &&
            point.originalLatitude !== null &&
            point.originalLongitude !== null ? (
              <Text
                variant="caption"
                color="accentText"
                numeric
                style={{ marginTop: 2 }}
              >
                {`${t.detail.originalPosition}: ${formatCoordinate(point.originalLatitude, point.originalLongitude)}`}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </Column>
  );
}
