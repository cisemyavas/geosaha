import type { PropsWithChildren } from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';

import { spacing } from '@/theme';

type SpacingKey = keyof typeof spacing;

export type RowProps = PropsWithChildren<{
  gap?: SpacingKey;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  wrap?: boolean;
  onLayout?: ViewProps['onLayout'];
  accessibilityRole?: ViewProps['accessibilityRole'];
  style?: ViewStyle;
}>;

/** Horizontal flex container. Saves repeating flexDirection/gap on every screen. */
export function Row({
  children,
  gap = 'md',
  align = 'center',
  justify = 'flex-start',
  wrap = false,
  onLayout,
  accessibilityRole,
  style,
}: RowProps) {
  return (
    <View
      onLayout={onLayout}
      accessibilityRole={accessibilityRole}
      style={[
        {
          flexDirection: 'row',
          alignItems: align,
          justifyContent: justify,
          gap: spacing[gap],
          flexWrap: wrap ? 'wrap' : 'nowrap',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type ColumnProps = PropsWithChildren<{
  gap?: SpacingKey;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  onLayout?: ViewProps['onLayout'];
  accessibilityRole?: ViewProps['accessibilityRole'];
  style?: ViewStyle;
}>;

/** Vertical flex container with a consistent gap. */
export function Column({
  children,
  gap = 'md',
  align = 'stretch',
  justify = 'flex-start',
  onLayout,
  accessibilityRole,
  style,
}: ColumnProps) {
  return (
    <View
      onLayout={onLayout}
      accessibilityRole={accessibilityRole}
      style={[
        {
          flexDirection: 'column',
          alignItems: align,
          justifyContent: justify,
          gap: spacing[gap],
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
