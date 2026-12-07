import {
  AlertTriangle,
  Hourglass,
  Info,
  Locate,
  WifiOff,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Linking, View } from 'react-native';

import { Button, Column, Text } from '@/components/ui';
import type { Guide, GuideKind } from '@/features/guide';
import { t } from '@/i18n';
import { useTheme } from '@/theme';

const ICONS: Record<GuideKind, LucideIcon> = {
  step: Info,
  busy: Hourglass,
  problem: AlertTriangle,
  searching: Locate,
  offline: WifiOff,
};

export type GuideCardProps = {
  guide: Guide;
  /** Asks for location again; used when the fix is not in the Settings app. */
  onRetry: () => void;
};

/**
 * The one yellow card that tells the surveyor what to do next. It shows one
 * message at a time, so the buttons below only have to name their action.
 * Renders nothing when there is nothing to say.
 */
export function GuideCard({ guide, onRetry }: GuideCardProps) {
  const theme = useTheme();
  const { message, footnote } = guide;

  // Read out each new instruction. Digits are ignored when deciding what is
  // new, so the walk-back distance does not trigger a reading every second.
  const text = message?.text ?? null;
  const lastSpoken = useRef<string | null>(null);
  useEffect(() => {
    const key = text?.replace(/\d+/g, '#') ?? null;
    if (key === lastSpoken.current) return;
    lastSpoken.current = key;
    if (text) AccessibilityInfo.announceForAccessibility(text);
  }, [text]);

  if (!message) return null;

  const Icon = ICONS[message.kind];
  const action = message.action;

  return (
    <View
      style={{
        backgroundColor: theme.colors.guideSurface,
        borderRadius: theme.radius.card,
        borderWidth: 1.5,
        borderColor: theme.colors.warning,
        paddingVertical: theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
        ...theme.elevation.card,
      }}
    >
      <Column gap="md">
        <View
          accessible
          accessibilityLabel={`${t.guide.accessibilityLabel}: ${message.text}`}
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: theme.spacing.md,
          }}
        >
          {/* The icon repeats what the sentence says, for a glance. */}
          <View style={{ paddingTop: 1 }}>
            <Icon size={22} strokeWidth={2.2} color={theme.colors.warningText} />
          </View>
          <Text variant="bodyMedium" style={{ flex: 1 }}>
            {message.text}
          </Text>
        </View>

        {action ? (
          <Button
            label={action.label}
            size="lg"
            fullWidth
            onPress={() => {
              if (action.opensSettings) {
                void Linking.openSettings();
                return;
              }
              onRetry();
            }}
          />
        ) : null}

        {footnote ? (
          <View
            accessible
            accessibilityLabel={footnote}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.sm,
              borderTopWidth: 1,
              borderTopColor: theme.colors.warning,
              paddingTop: theme.spacing.sm,
            }}
          >
            <WifiOff size={16} strokeWidth={2.2} color={theme.colors.warningText} />
            <Text variant="callout" color="warningText" style={{ flex: 1 }}>
              {footnote}
            </Text>
          </View>
        ) : null}
      </Column>
    </View>
  );
}
