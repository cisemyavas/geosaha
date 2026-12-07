import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Text } from './Text';

export type ToastProps = {
  /** Null hides the toast. */
  message: string | null;
};

/** Floating confirmation, anchored above the bottom safe area. */
export function Toast({ message }: ToastProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  if (!message) return null;

  return (
    <View
      // Announced to a screen reader, which would otherwise never learn the
      // action succeeded.
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: theme.spacing.xxl,
        right: theme.spacing.xxl,
        bottom: insets.bottom + theme.spacing.huge,
        alignItems: 'center',
      }}
    >
      <View
        style={{
          backgroundColor: theme.colors.text,
          borderRadius: theme.radius.pill,
          paddingHorizontal: theme.spacing.xl,
          paddingVertical: theme.spacing.md,
          ...theme.elevation.floating,
        }}
      >
        <Text variant="callout" style={{ color: theme.colors.bg }}>
          {message}
        </Text>
      </View>
    </View>
  );
}
