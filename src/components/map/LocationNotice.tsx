import { AlertTriangle } from 'lucide-react-native';
import { Linking, View } from 'react-native';

import { Button, Card, Column, Row, Text } from '@/components/ui';
import { locationProblem, type LocationStatus } from '@/features/location';
import { useTheme } from '@/theme';

export type LocationNoticeProps = {
  status: LocationStatus;
  /** False once the OS will no longer show the permission prompt. */
  canAskAgain: boolean;
  onRetry: () => void;
};

/**
 * Explains a blocked location state and offers the one action that fixes it.
 * Returns null while location is usable, so the map stays uncovered.
 */
export function LocationNotice({
  status,
  canAskAgain,
  onRetry,
}: LocationNoticeProps) {
  const theme = useTheme();
  const notice = locationProblem(status, canAskAgain);
  if (!notice) return null;

  const handlePress = () => {
    if (notice.opensSettings) {
      void Linking.openSettings();
      return;
    }
    onRetry();
  };

  return (
    <Card variant="raised" padded={false} style={{ overflow: 'hidden' }}>
      <View style={{ height: 4, backgroundColor: theme.colors.warning }} />
      <Column gap="lg" style={{ padding: theme.spacing.xl }}>
        <Row gap="md" align="flex-start">
          <AlertTriangle
            size={22}
            strokeWidth={2.2}
            color={theme.colors.warningText}
          />
          <Column gap="xs" style={{ flex: 1 }}>
            <Text variant="heading">{notice.title}</Text>
            <Text variant="callout" color="textMuted">
              {notice.body}
            </Text>
          </Column>
        </Row>
        <Button label={notice.action} size="lg" fullWidth onPress={handlePress} />
      </Column>
    </Card>
  );
}
