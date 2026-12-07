import { View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export type BadgeTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'accent';

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  style?: ViewStyle;
};

export function Badge({ label, tone = 'neutral', style }: BadgeProps) {
  const theme = useTheme();

  // The `*Text` shades clear 4.5:1 on their own tint; the raw brand hues
  // do not, so they are never used for badge labels.
  const tones: Record<BadgeTone, { bg: string; fg: string }> = {
    neutral: { bg: theme.colors.surfaceSunken, fg: theme.colors.textMuted },
    primary: { bg: theme.colors.primarySoft, fg: theme.colors.primaryText },
    success: { bg: theme.colors.successSoft, fg: theme.colors.successText },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warningText },
    danger: { bg: theme.colors.dangerSoft, fg: theme.colors.dangerText },
    accent: { bg: theme.colors.accentSoft, fg: theme.colors.accentText },
  };

  const { bg, fg } = tones[tone];

  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: theme.radius.pill,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.xs + 2,
          alignSelf: 'flex-start',
        },
        style,
      ]}
    >
      <Text variant="callout" style={{ color: fg }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
