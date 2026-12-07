import { Check } from 'lucide-react-native';
import { Platform, Pressable, View } from 'react-native';

import { Badge, Column, Row, Text } from '@/components/ui';
import { t } from '@/i18n';
import { formatDateTime } from '@/lib/format';
import { useTheme } from '@/theme';
import type { Area } from '@/types/domain';

import { AreaShape } from './AreaShape';

export type AreaCardProps = {
  area: Area;
  /** True while the list is in selection mode. */
  selecting: boolean;
  selected: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

/** One saved measurement in the list: its shape, name, mode and date. */
export function AreaCard({
  area,
  selecting,
  selected,
  onPress,
  onLongPress,
}: AreaCardProps) {
  const theme = useTheme();
  const dateText = formatDateTime(area.createdAt);
  const modeText = area.mode === 'quad' ? t.mode.quad : t.mode.free;

  return (
    <Pressable
      accessibilityRole={selecting ? 'checkbox' : 'button'}
      accessibilityState={selecting ? { checked: selected } : undefined}
      accessibilityLabel={`${area.name}, ${modeText}, ${dateText}`}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: theme.colors.primarySoft }}
      style={({ pressed }) => [
        {
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radius.card,
          borderWidth: selected ? 2.5 : 1,
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          padding: theme.spacing.lg,
          overflow: 'hidden',
          opacity: pressed && Platform.OS !== 'android' ? 0.85 : 1,
        },
        theme.elevation.card,
      ]}
    >
      <Row gap="lg" align="center">
        {selecting ? (
          // A tick box rather than only a coloured border: selection has to be
          // visible in glare and without relying on colour.
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 8,
              borderWidth: 2,
              borderColor: selected
                ? theme.colors.primary
                : theme.colors.borderStrong,
              backgroundColor: selected ? theme.colors.primary : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {selected ? (
              <Check size={18} strokeWidth={3} color={theme.colors.onPrimary} />
            ) : null}
          </View>
        ) : (
          <AreaShape parts={area.parts} mode={area.mode} />
        )}

        <Column gap="xs" style={{ flex: 1 }}>
          <Row gap="sm" align="center">
            <Text variant="subheading" numberOfLines={1} style={{ flex: 1 }}>
              {area.name}
            </Text>
            <Badge
              label={modeText}
              tone={area.mode === 'quad' ? 'primary' : 'success'}
            />
          </Row>

          {/* The date is the only second line, so it is set in the darker
              muted text rather than the faint caption, to hold up in glare. */}
          <Text variant="callout" color="textMuted" numeric>
            {dateText}
          </Text>
        </Column>
      </Row>
    </Pressable>
  );
}
