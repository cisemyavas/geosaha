import { View } from 'react-native';

import { Badge, Button, Card, Column, Row, Text } from '@/components/ui';
import { t } from '@/i18n';
import { allPoints } from '@/lib/geo';
import { useTheme } from '@/theme';
import type { Draft } from '@/types/domain';

export type DraftResumeCardProps = {
  draft: Draft;
  onResume: () => void;
  onDelete: () => void;
};

/**
 * Offered on the main map whenever an unfinished measurement exists, so a
 * surveyor whose phone died mid-walk finds their work on the first screen.
 */
export function DraftResumeCard({
  draft,
  onResume,
  onDelete,
}: DraftResumeCardProps) {
  const theme = useTheme();

  return (
    <Card variant="raised" padded={false} style={{ overflow: 'hidden' }}>
      {/* An accent stripe marks the card as unfinished work without relying
          on colour alone — the title says so too. */}
      <View style={{ height: 4, backgroundColor: theme.colors.accent }} />

      <Column gap="lg" style={{ padding: theme.spacing.xl }}>
        <Row gap="md" justify="space-between" align="flex-start">
          <Column gap="xs" style={{ flex: 1 }}>
            <Text variant="heading" numberOfLines={1}>
              {t.map.draftTitle}
            </Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {draft.name}
            </Text>
          </Column>
          <Badge
            label={draft.mode === 'quad' ? t.mode.quad : t.mode.free}
            tone={draft.mode === 'quad' ? 'primary' : 'success'}
          />
        </Row>

        <Column gap="xs">
          <Text variant="label" color="textMuted">
            {t.map.draftPoints}
          </Text>
          <Text variant="subheading" numeric>
            {String(allPoints(draft).length + draft.points.length)}
          </Text>
        </Column>

        <Row gap="md">
          <Button
            label={t.map.draftResume}
            size="lg"
            onPress={onResume}
            style={{ flex: 2 }}
          />
          <Button
            label={t.map.draftDelete}
            variant="secondary"
            size="lg"
            onPress={onDelete}
            style={{ flex: 1 }}
          />
        </Row>
      </Column>
    </Card>
  );
}
