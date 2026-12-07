import type { LucideIcon } from 'lucide-react-native';
import { Platform, Pressable, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export type PillButtonProps = {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  /** `floating` sits over the map; `plain` sits on a surface. */
  variant?: 'floating' | 'plain';
  accessibilityLabel?: string;
  disabled?: boolean;
  style?: ViewStyle;
};

/**
 * Rounded icon-and-label control for overlays, where a full-width button would
 * hide the map. Still 48dp tall, so it is easy to hit with a gloved thumb.
 */
export function PillButton({
  label,
  icon: Icon,
  onPress,
  variant = 'floating',
  accessibilityLabel,
  disabled = false,
  style,
}: PillButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={
        disabled ? undefined : { color: theme.colors.primarySoft }
      }
      style={({ pressed }) => [
        {
          minHeight: theme.sizes.touchMin,
          borderRadius: theme.radius.pill,
          paddingHorizontal: theme.spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          backgroundColor: theme.colors.surface,
          overflow: 'hidden',
          // A hairline keeps a light control readable over bright imagery.
          borderWidth: variant === 'floating' ? 1 : 0,
          borderColor: theme.colors.borderStrong,
          opacity: disabled
            ? 0.45
            : pressed && Platform.OS !== 'android'
              ? 0.8
              : 1,
        },
        variant === 'floating' ? theme.elevation.floating : null,
        style,
      ]}
    >
      {Icon ? (
        <Icon size={20} strokeWidth={2.2} color={theme.colors.text} />
      ) : null}
      <View>
        <Text variant="callout" numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
