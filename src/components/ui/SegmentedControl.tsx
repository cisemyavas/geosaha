import { Platform, Pressable, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export type SegmentedOption<T extends string | number> = {
  value: T;
  label: string;
};

export type SegmentedControlProps<T extends string | number> = {
  options: readonly SegmentedOption<T>[];
  /** Null selects nothing, for a choice the user has to make themselves. */
  value: T | null;
  onChange: (next: T) => void;
  /** Names the group for screen readers, e.g. "Tema". */
  accessibilityLabel?: string;
  style?: ViewStyle;
};

/** Used for theme choice, measurement mode, list sorting and setting pickers. */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  accessibilityLabel,
  style,
}: SegmentedControlProps<T>) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          flexDirection: 'row',
          backgroundColor: theme.colors.surfaceSunken,
          borderRadius: theme.radius.input,
          padding: theme.spacing.xs,
          gap: theme.spacing.xs,
        },
        style,
      ]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, checked: selected }}
            onPress={() => onChange(option.value)}
            android_ripple={
              selected ? undefined : { color: theme.colors.primarySoft }
            }
            style={({ pressed }) => ({
              flex: 1,
              // Android's 48dp minimum; the padding keeps the row compact.
              minHeight: theme.sizes.touchMin,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: theme.radius.input - 2,
              overflow: 'hidden',
              backgroundColor: selected ? theme.colors.surface : 'transparent',
              // A selected segment is also outlined, so the state does not
              // rest on colour alone.
              borderWidth: selected ? 1.5 : 0,
              borderColor: selected ? theme.colors.primary : 'transparent',
              opacity:
                pressed && !selected && Platform.OS !== 'android' ? 0.6 : 1,
            })}
          >
            <Text
              variant={selected ? 'subheading' : 'body'}
              color={selected ? 'primaryText' : 'textMuted'}
              numberOfLines={1}
              // With a large system font, a long label shrinks instead of
              // losing its end.
              adjustsFontSizeToFit
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
