import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Platform, Pressable, View } from 'react-native';

import { Column, Row, Text } from '@/components/ui';
import { useTheme } from '@/theme';

export type ModeCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Mode hue from the spec: blue for quad, green for free. */
  accentColor: string;
  /** Read out after the label, saying what the tap does. */
  accessibilityHint: string;
  onPress: () => void;
};

/**
 * One of the two large mode cards on the New Measurement screen. Tapping one
 * starts measuring in that mode, so the card reads as a button: the arrow on
 * the right says it leads somewhere, not that it selects something.
 */
export function ModeCard({
  icon: Icon,
  title,
  description,
  accentColor,
  accessibilityHint,
  onPress,
}: ModeCardProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primarySoft }}
      style={({ pressed }) => [
        {
          borderRadius: theme.radius.card,
          borderWidth: 1.5,
          borderColor: theme.colors.borderStrong,
          backgroundColor: theme.colors.surface,
          padding: theme.spacing.xl,
          overflow: 'hidden',
          minHeight: 96,
          opacity: pressed && Platform.OS !== 'android' ? 0.85 : 1,
        },
        theme.elevation.card,
      ]}
    >
      <Row gap="lg" align="center">
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: theme.radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: accentColor,
          }}
        >
          <Icon size={22} strokeWidth={2.4} color={theme.colors.onPrimary} />
        </View>

        <Column gap="xs" style={{ flex: 1 }}>
          <Text variant="subheading">{title}</Text>
          <Text variant="callout" color="textMuted">
            {description}
          </Text>
        </Column>

        <ChevronRight
          size={24}
          strokeWidth={2.4}
          color={theme.colors.textMuted}
        />
      </Row>
    </Pressable>
  );
}
