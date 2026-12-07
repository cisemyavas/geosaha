import type { LucideIcon } from 'lucide-react-native';
import { Platform, Pressable, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

export type IconButtonProps = {
  icon: LucideIcon;
  /** Required: the control has no visible text. */
  accessibilityLabel: string;
  onPress: () => void;
  /** `floating` sits on the map; `plain` sits on a surface. */
  variant?: 'floating' | 'plain' | 'primary';
  active?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

/**
 * Round icon control sized to the Android 48dp minimum, for the map overlay
 * buttons where a text label would cover the map.
 */
export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  variant = 'floating',
  active = false,
  disabled = false,
  style,
}: IconButtonProps) {
  const theme = useTheme();

  const background =
    variant === 'primary'
      ? theme.colors.primary
      : active
        ? theme.colors.primarySoft
        : theme.colors.surface;

  const iconColor =
    variant === 'primary'
      ? theme.colors.onPrimary
      : active
        ? theme.colors.primaryText
        : theme.colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={
        disabled ? undefined : { color: theme.colors.primarySoft, radius: 28 }
      }
      style={({ pressed }) => [
        {
          width: theme.sizes.touchMin,
          height: theme.sizes.touchMin,
          borderRadius: theme.radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: background,
          overflow: 'hidden',
          // A hairline keeps the control readable against bright satellite
          // imagery, where a white button alone can disappear.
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
      <Icon size={22} strokeWidth={2} color={iconColor} />
    </Pressable>
  );
}
