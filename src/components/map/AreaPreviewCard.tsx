import { X } from 'lucide-react-native';
import { View } from 'react-native';

import { Button, Card, Column, IconButton, Row, Text } from '@/components/ui';
import { t } from '@/i18n';
import { formatDateTime } from '@/lib/format';
import { useTheme } from '@/theme';
import type { Area } from '@/types/domain';

export type AreaPreviewCardProps = {
  area: Area;
  onOpen: () => void;
  onDismiss: () => void;
};

/** Shown when a saved area on the map is tapped: which one it is, and a way in. */
export function AreaPreviewCard({
  area,
  onOpen,
  onDismiss,
}: AreaPreviewCardProps) {
  const theme = useTheme();

  return (
    <Card variant="raised" padded={false} style={{ overflow: 'hidden' }}>
      <Column gap="lg" style={{ padding: theme.spacing.xl }}>
        <Row gap="md" align="flex-start">
          <View style={{ flex: 1 }}>
            <Text variant="heading" numberOfLines={2}>
              {area.name}
            </Text>
            <Text variant="caption" color="textMuted">
              {formatDateTime(area.createdAt)}
            </Text>
          </View>
          <IconButton
            icon={X}
            variant="plain"
            accessibilityLabel={t.map.dismissPreview}
            onPress={onDismiss}
          />
        </Row>

        <Button
          label={t.map.openDetail}
          variant="secondary"
          fullWidth
          onPress={onOpen}
        />
      </Column>
    </Card>
  );
}
