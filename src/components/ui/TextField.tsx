import { useState, type Ref } from 'react';
import {
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  /** Reaches the input itself, so a form can move focus to it. */
  ref?: Ref<TextInputInstance>;
  /** Always visible: a placeholder-only label disappears as soon as you type. */
  label: string;
  /** Shown under the field, in danger colour, and announced to the reader. */
  error?: string | null;
  /** Shown under the field when there is no error. */
  hint?: string;
  style?: ViewStyle;
};

export function TextField({
  label,
  error = null,
  hint,
  style,
  onFocus,
  onBlur,
  multiline,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? theme.colors.dangerStrong
    : focused
      ? theme.colors.primary
      : theme.colors.borderStrong;

  return (
    <View style={[{ gap: theme.spacing.sm }, style]}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>

      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.colors.textFaint}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        multiline={multiline}
        // A multiline field starts its text at the top; the default centres
        // it, which looks like a bug once the box is three lines tall.
        textAlignVertical={multiline ? 'top' : 'center'}
        style={{
          minHeight: multiline ? 96 : theme.sizes.touchMin + 4,
          borderRadius: theme.radius.input,
          // 2px when focused or invalid, so the state is visible in sunlight
          // and is not carried by colour alone.
          borderWidth: focused || error ? 2 : 1.5,
          borderColor,
          backgroundColor: theme.colors.surface,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.md,
          color: theme.colors.text,
          ...theme.typography.body,
        }}
        {...rest}
      />

      {error ? (
        <Text variant="caption" color="dangerText" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
