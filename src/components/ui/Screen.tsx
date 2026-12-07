import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

export type ScreenProps = PropsWithChildren<{
  /** Wraps content in a ScrollView. Off for map screens that must fill. */
  scroll?: boolean;
  /** Horizontal page padding. Off when a child needs to bleed edge-to-edge. */
  padded?: boolean;
  edges?: readonly Edge[];
  style?: ViewStyle;
}>;

export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top', 'bottom', 'left', 'right'],
  style,
}: ScreenProps) {
  const theme = useTheme();
  const pad = padded ? { paddingHorizontal: theme.spacing.xl } : null;

  return (
    <SafeAreaView
      edges={edges}
      style={[styles.flex, { backgroundColor: theme.colors.bg }]}
    >
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            pad,
            { paddingBottom: theme.spacing.huge },
            style,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, pad, style]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
