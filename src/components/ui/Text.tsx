import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme, type Colors, type TypographyVariant } from '@/theme';

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  /** Semantic color key from the theme; defaults to primary body text. */
  color?: keyof Colors;
  /** Tabular figures, for measurement values that must not shift width. */
  numeric?: boolean;
  align?: 'auto' | 'left' | 'right' | 'center';
};

export function Text({
  variant = 'body',
  color = 'text',
  numeric = false,
  align,
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();

  return (
    <RNText
      {...rest}
      style={[
        theme.typography[variant],
        { color: theme.colors[color] },
        align ? { textAlign: align } : null,
        numeric ? { fontVariant: ['tabular-nums' as const] } : null,
        style,
      ]}
    />
  );
}
