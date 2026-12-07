import {
  ActivityIndicator,
  Platform,
  Pressable,
  View,
  type PressableProps,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
/** `action` is the 72dp primary measuring button from the project spec. */
export type ButtonSize = 'md' | 'lg' | 'action';

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  /**
   * Lines the label may take. Two lets a long label in a half-width button
   * wrap instead of being cut off; shrinking it would not read in sunlight.
   */
  labelLines?: 1 | 2;
  style?: ViewStyle;
};

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  labelLines = 1,
  disabled,
  accessibilityLabel,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled === true || loading;

  const surface: Record<ButtonVariant, ViewStyle> = {
    primary: { backgroundColor: theme.colors.primary },
    secondary: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1.5,
      borderColor: theme.colors.borderStrong,
    },
    ghost: { backgroundColor: 'transparent' },
    // The darker fill keeps a white label above 4.5:1.
    danger: { backgroundColor: theme.colors.dangerStrong },
  };

  const labelColor =
    variant === 'primary' || variant === 'danger'
      ? 'onPrimary'
      : variant === 'ghost'
        ? 'primaryText'
        : 'text';

  const height =
    size === 'action'
      ? theme.sizes.primaryAction
      : size === 'lg'
        ? 56
        : theme.sizes.touchMin;

  const rippleColor =
    variant === 'primary' || variant === 'danger'
      ? 'rgba(255, 255, 255, 0.24)'
      : theme.colors.primarySoft;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      // Android gets a ripple; iOS falls back to the opacity change below.
      android_ripple={isDisabled ? undefined : { color: rippleColor }}
      style={({ pressed }) => [
        {
          minHeight: height,
          borderRadius: theme.radius.input,
          paddingHorizontal: theme.spacing.xxl,
          paddingVertical: labelLines > 1 ? theme.spacing.xs : 0,
          alignItems: 'center',
          justifyContent: 'center',
          // Clips the ripple to the rounded corners.
          overflow: 'hidden',
          opacity: isDisabled
            ? 0.45
            : pressed && Platform.OS !== 'android'
              ? 0.85
              : 1,
        },
        surface[variant],
        fullWidth ? { alignSelf: 'stretch' } : null,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          color={
            variant === 'primary' || variant === 'danger'
              ? theme.colors.onPrimary
              : theme.colors.primaryText
          }
        />
      ) : (
        <View>
          <Text
            variant={size === 'md' ? 'bodyMedium' : 'subheading'}
            color={labelColor}
            align="center"
            numberOfLines={labelLines}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
