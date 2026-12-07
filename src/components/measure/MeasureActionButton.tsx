import { Platform, Pressable, View } from 'react-native';

import { ProgressRing, Text } from '@/components/ui';
import type { SamplingProgress } from '@/features/measure';
import { t } from '@/i18n';
import { useTheme } from '@/theme';

export type MeasureActionTone = 'primary' | 'success' | 'neutral';

/** The ring for a point being sampled, captioned "7 sn"; none when idle. */
export function samplingRing(
  progress: SamplingProgress | null,
): MeasureActionButtonProps['ring'] {
  if (!progress) return undefined;
  return {
    progress: progress.fraction,
    caption: t.measure.captureSeconds(progress.seconds),
  };
}

export type MeasureActionButtonProps = {
  /** The action itself, e.g. "İkinci Köşeyi Kaydet". Instructions go in the guide card. */
  label: string;
  onPress: () => void;
  tone?: MeasureActionTone;
  disabled?: boolean;
  /** Shows the progress ring. `progress` is 0…1. */
  ring?: { progress: number; caption: string };
};

/**
 * The 72dp primary measuring control from the spec: one unmistakable target in
 * the bottom third of the screen, reachable with one thumb.
 */
export function MeasureActionButton({
  label,
  onPress,
  tone = 'primary',
  disabled = false,
  ring,
}: MeasureActionButtonProps) {
  const theme = useTheme();

  const background =
    tone === 'success'
      ? // The brand green is a fill colour, not a backing for white text: the
        // darker shade is what clears AA under the label.
        theme.colors.successStrong
      : tone === 'neutral'
        ? theme.colors.surface
        : theme.colors.primary;

  const onBackground =
    tone === 'neutral' ? theme.colors.text : theme.colors.onPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: ring !== undefined }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={
        disabled
          ? undefined
          : {
              color:
                tone === 'neutral'
                  ? theme.colors.primarySoft
                  : 'rgba(255, 255, 255, 0.24)',
            }
      }
      style={({ pressed }) => [
        {
          minHeight: theme.sizes.primaryAction,
          borderRadius: theme.radius.sheet,
          backgroundColor: background,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: theme.spacing.lg,
          paddingHorizontal: theme.spacing.xl,
          overflow: 'hidden',
          borderWidth: tone === 'neutral' ? 1.5 : 0,
          borderColor: theme.colors.borderStrong,
          opacity: disabled
            ? 0.45
            : pressed && Platform.OS !== 'android'
              ? 0.85
              : 1,
        },
        theme.elevation.floating,
      ]}
    >
      {ring ? (
        <ProgressRing
          progress={ring.progress}
          size={44}
          strokeWidth={4}
          color={onBackground}
          trackColor={
            tone === 'neutral'
              ? theme.colors.surfaceSunken
              : 'rgba(255, 255, 255, 0.32)'
          }
        >
          <Text variant="label" numeric style={{ color: onBackground }}>
            {ring.caption}
          </Text>
        </ProgressRing>
      ) : null}

      <View style={{ flexShrink: 1 }}>
        {/* "Dördüncü Köşeyi Kaydet" is long for a 320dp phone; shrinking a
            little beats cutting the word that says which corner. */}
        <Text
          variant="heading"
          align="center"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={{ color: onBackground }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
