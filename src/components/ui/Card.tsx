import type { PropsWithChildren } from 'react';
import { View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

export type CardProps = PropsWithChildren<{
  /** `flat` sits on the background, `raised` lifts with a shadow. */
  variant?: 'flat' | 'raised';
  padded?: boolean;
  style?: ViewStyle;
}>;

export function Card({
  children,
  variant = 'flat',
  padded = true,
  style,
}: CardProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radius.card,
          borderWidth: variant === 'flat' ? 1 : 0,
          borderColor: theme.colors.border,
        },
        variant === 'raised' ? theme.elevation.card : null,
        padded ? { padding: theme.spacing.xl } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}
