import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InfoRows, type InfoRow } from '@/components/area';
import {
  Button,
  Card,
  Column,
  Row,
  Screen,
  ScreenHeader,
  Text,
  Toast,
} from '@/components/ui';
import { useExport } from '@/features/export';
import { t } from '@/i18n';
import { formatFileSize, formatNumber } from '@/lib/format';
import { useAreasStore } from '@/store';
import { useTheme } from '@/theme';

/** Param value that means every saved area, so the link stays short. */
const ALL = 'all';

/**
 * How much of the file the preview renders. A full export can run to
 * megabytes, and laying that out as text would stall the screen for no gain —
 * nobody proof-reads a megabyte of JSON on a phone.
 */
const PREVIEW_CHARS = 4000;

/** At most this many validator complaints are listed before summarising. */
const PROBLEMS_SHOWN = 3;

/** The app bundles Inter only, so the preview borrows the system monospace. */
const MONO = Platform.select({ ios: 'Menlo', android: 'monospace' });

export default function ExportScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const allAreas = useAreasStore((state) => state.areas);
  const { ids } = useLocalSearchParams<{ ids: string }>();

  const [barHeight, setBarHeight] = useState<number>(0);

  const areas = useMemo(() => {
    if (ids === ALL) return allAreas;
    const wanted = new Set((ids ?? '').split(',').filter(Boolean));
    return allAreas.filter((area) => wanted.has(area.id));
  }, [allAreas, ids]);

  const { payload, working, error, toastMessage, share, copy } =
    useExport(areas);

  if (areas.length === 0) {
    return (
      <Screen>
        <ScreenHeader title={t.export.title} onBack={() => router.back()} />
        <Card variant="raised" style={{ marginTop: theme.spacing.lg }}>
          <Column gap="lg" align="flex-start">
            <Text variant="heading">{t.export.emptyTitle}</Text>
            <Text variant="body" color="textMuted">
              {t.export.emptyBody}
            </Text>
            <Button
              label={t.export.emptyAction}
              variant="secondary"
              fullWidth
              onPress={() => router.back()}
            />
          </Column>
        </Card>
      </Screen>
    );
  }

  const summaryRows: InfoRow[] = payload
    ? [
        { label: t.export.summaryFileName, value: payload.fileName },
        { label: t.export.summaryAreas, value: formatNumber(payload.areaCount) },
        {
          label: t.export.summaryPoints,
          value: formatNumber(payload.pointCount),
        },
        // Only free-mode walks have a track; a row of zero would only puzzle.
        ...(payload.trackPointCount > 0
          ? [
              {
                label: t.export.summaryTrackPoints,
                value: formatNumber(payload.trackPointCount),
              },
            ]
          : []),
        { label: t.export.summarySize, value: formatFileSize(payload.byteLength) },
      ]
    : [];

  const previewText = payload
    ? payload.text.slice(0, PREVIEW_CHARS)
    : t.export.building;

  const truncated = payload !== null && payload.text.length > PREVIEW_CHARS;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        scroll
        style={{ paddingBottom: barHeight + theme.spacing.xxl }}
      >
        <ScreenHeader
          title={t.export.title}
          subtitle={
            areas.length === 1
              ? t.export.subtitleSingle
              : t.export.subtitleMany(areas.length)
          }
          onBack={() => router.back()}
        />

        <Column gap="xxl" style={{ paddingTop: theme.spacing.sm }}>
          <Column gap="md">
            <Text variant="subheading">{t.export.summaryTitle}</Text>
            <Card variant="raised">
              {payload ? (
                <InfoRows rows={summaryRows} />
              ) : (
                <Text variant="body" color="textMuted">
                  {t.export.building}
                </Text>
              )}
            </Card>
          </Column>

          {/* The validator ran on the file that is about to leave the phone.
              A complaint does not block the share — the surveyor is in the
              field and the recipient can still open the file — but it is said
              out loud rather than swallowed. */}
          {payload && payload.problems.length > 0 ? (
            <Card
              variant="raised"
              style={{
                backgroundColor: theme.colors.warningSoft,
                borderColor: theme.colors.warning,
              }}
            >
              <Column gap="sm" align="flex-start">
                <Row gap="sm" align="center">
                  <AlertTriangle
                    size={18}
                    strokeWidth={2.2}
                    color={theme.colors.warningText}
                  />
                  <Text variant="subheading" color="warningText">
                    {t.export.problemsTitle}
                  </Text>
                </Row>
                <Text variant="callout" color="warningText">
                  {t.export.problemsBody}
                </Text>
                {payload.problems.slice(0, PROBLEMS_SHOWN).map((problem) => (
                  <Text
                    key={`${problem.path}-${problem.message}`}
                    variant="caption"
                    color="warningText"
                  >
                    {`${problem.path}: ${problem.message}`}
                  </Text>
                ))}
                {payload.problems.length > PROBLEMS_SHOWN ? (
                  <Text variant="caption" color="warningText">
                    {t.export.problemsMore(
                      payload.problems.length - PROBLEMS_SHOWN,
                    )}
                  </Text>
                ) : null}
              </Column>
            </Card>
          ) : null}

          {error ? (
            <Card
              variant="raised"
              style={{
                backgroundColor: theme.colors.dangerSoft,
                borderColor: theme.colors.danger,
              }}
            >
              <Text
                variant="callout"
                color="dangerText"
                accessibilityLiveRegion="polite"
              >
                {error}
              </Text>
            </Card>
          ) : null}

          <Column gap="md">
            <Text variant="subheading">{t.export.preview}</Text>
            <Card style={{ backgroundColor: theme.colors.surfaceSunken }}>
              <Text
                variant="caption"
                style={{ fontFamily: MONO, lineHeight: 18 }}
              >
                {previewText}
              </Text>
            </Card>
            {truncated && payload ? (
              <Text variant="caption" color="textMuted">
                {t.export.previewTruncated(
                  formatNumber(PREVIEW_CHARS),
                  formatNumber(payload.text.length),
                )}
              </Text>
            ) : null}
          </Column>

          <Text variant="caption" color="textFaint">
            {t.export.hint}
          </Text>
        </Column>
      </Screen>

      {/* The two actions stay pinned to the bottom third: the preview above
          them can be any length, and a surveyor should never have to scroll a
          file to reach the button that sends it. */}
      <View
        onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: theme.spacing.xl,
          paddingTop: theme.spacing.lg,
          paddingBottom: insets.bottom + theme.spacing.lg,
          backgroundColor: theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          ...theme.elevation.floating,
        }}
      >
        <Column gap="md">
          <Button
            label={t.export.copy}
            variant="secondary"
            fullWidth
            disabled={!payload || working}
            onPress={copy}
          />
          <Button
            label={t.export.share}
            size="lg"
            fullWidth
            disabled={!payload || working}
            onPress={share}
          />
        </Column>
      </View>

      <Toast message={toastMessage} />
    </View>
  );
}
