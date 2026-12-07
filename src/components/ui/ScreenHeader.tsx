import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { t } from '@/i18n';
import { useTheme } from '@/theme';

import { IconButton } from './IconButton';
import { Row } from './Row';
import { Text } from './Text';

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** Omit to hide the back control, e.g. on a root screen. */
  onBack?: () => void;
  /** Action control shown at the trailing edge. */
  right?: ReactNode;
};

/** Title row shared by every pushed screen, so headers never drift apart. */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
}: ScreenHeaderProps) {
  const theme = useTheme();

  return (
    <Row
      gap="md"
      align="center"
      style={{
        paddingVertical: theme.spacing.md,
        minHeight: theme.sizes.touchMin + theme.spacing.lg,
      }}
    >
      {onBack ? (
        <IconButton
          icon={ChevronLeft}
          variant="plain"
          accessibilityLabel={t.common.back}
          onPress={onBack}
          style={{ marginLeft: -theme.spacing.md }}
        />
      ) : null}

      <View style={{ flex: 1 }}>
        <Text variant="title" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right}
    </Row>
  );
}
