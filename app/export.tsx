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
  Divider,
  Row,
  Screen,
  ScreenHeader,
  Text,
  Toast,
} from '@/components/ui';
import { useExport } from '@/features/export';
import { t } from '@/i18n';
import { formatFileSize, formatNumber } from '@/lib/format';
import type { ExportFile, GeoJsonProblem } from '@/lib/geojson';
import { useAreasStore } from '@/store';
import { useTheme } from '@/theme';

/** Param value that means every saved area, so the link stays short. */
const ALL = 'all';

/**
 * How much of the file the preview renders. A file can run long, and laying
 * all of it out as text would stall the screen for no gain: nobody
 * proof-reads hundreds of coordinates on a phone.
 */
const PREVIEW_CHARS = 4000;

/** At most this many complaints or left-out areas are listed before summarising. */
const PROBLEMS_SHOWN = 3;

/** The app bundles Inter only, so the preview borrows the system monospace. */
const MONO = Platform.select({ ios: 'Menlo', android: 'monospace' });

function total(
  files: readonly ExportFile[],
  key: 'polygonCount' | 'cornerCount' | 'byteLength',
): number {
  return files.reduce((sum, file) => sum + file[key], 0);
}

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

  const { payload, working, error, toastMessage, download, share, copy } =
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

  const files = payload?.files ?? [];
  const skipped = payload?.skipped ?? [];
  const only = files.length === 1 ? files[0] : undefined;
  // Several files can only be downloaded. Until they are built, the
  // selection says how many to expect.
  const many = payload ? files.length > 1 : areas.length > 1;
  // Every area was left out: all there is to show is why.
  const nothingToWrite = payload !== null && files.length === 0;

  const summaryRows: InfoRow[] = [
    only
      ? { label: t.export.summaryFileName, value: only.fileName }
      : { label: t.export.summaryFileCount, value: formatNumber(files.length) },
    {
      label: t.export.summaryAreas,
      value: formatNumber(total(files, 'polygonCount')),
    },
    {
      label: t.export.summaryPoints,
      value: formatNumber(total(files, 'cornerCount')),
    },
    {
      label: t.export.summarySize,
      value: formatFileSize(total(files, 'byteLength')),
    },
  ];

  // With several files, each complaint names the file it is about.
  const problems: GeoJsonProblem[] = files.flatMap((file) =>
    file.problems.map((problem) =>
      many ? { ...problem, path: `${file.fileName} ${problem.path}` } : problem,
    ),
  );

  const previewText = only
    ? only.text.slice(0, PREVIEW_CHARS)
    : t.export.building;

  const truncated = only !== undefined && only.text.length > PREVIEW_CHARS;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        scroll
        style={{
          paddingBottom: (nothingToWrite ? 0 : barHeight) + theme.spacing.xxl,
        }}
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
          {nothingToWrite ? null : (
            <Column gap="md">
              <Text variant="subheading">
                {many ? t.export.summaryTitleMany : t.export.summaryTitle}
              </Text>
              <Card variant="raised">
                {payload ? (
                  <Column gap="sm">
                    <InfoRows rows={summaryRows} />
                    {/* Several files have no preview: their names show what
                        lands in the folder. */}
                    {many
                      ? files.map((file) => (
                          <Column key={file.id} gap="sm">
                            <Divider />
                            <Text
                              variant="callout"
                              numberOfLines={1}
                              ellipsizeMode="middle"
                            >
                              {file.fileName}
                            </Text>
                          </Column>
                        ))
                      : null}
                  </Column>
                ) : (
                  <Text variant="body" color="textMuted">
                    {t.export.building}
                  </Text>
                )}
              </Card>
              {many ? (
                <Text variant="caption" color="textMuted">
                  {t.export.singleOnly}
                </Text>
              ) : null}
            </Column>
          )}

          {/* Areas measured before the app asked for an ID and a side cannot
              be written in this format. They are named, with the reason,
              rather than silently missing from the folder. */}
          {skipped.length > 0 ? (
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
                    {t.export.skippedTitle(skipped.length)}
                  </Text>
                </Row>
                <Text variant="callout" color="warningText">
                  {t.export.skippedBody}
                </Text>
                {skipped.slice(0, PROBLEMS_SHOWN).map((area) => (
                  <Text key={area.id} variant="caption" color="warningText">
                    {`${area.name}: ${area.blockers
                      .map((blocker) => t.export.skippedReason[blocker])
                      .join(', ')}`}
                  </Text>
                ))}
                {skipped.length > PROBLEMS_SHOWN ? (
                  <Text variant="caption" color="warningText">
                    {t.export.skippedMore(skipped.length - PROBLEMS_SHOWN)}
                  </Text>
                ) : null}
              </Column>
            </Card>
          ) : null}

          {/* The validator ran on the files that are about to leave the
              phone. A complaint does not block them — the surveyor is in the
              field and the recipient can still open the file — but it is said
              out loud rather than swallowed. */}
          {problems.length > 0 ? (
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
                {problems.slice(0, PROBLEMS_SHOWN).map((problem, index) => (
                  <Text
                    key={`${index}-${problem.path}`}
                    variant="caption"
                    color="warningText"
                  >
                    {`${problem.path}: ${problem.message}`}
                  </Text>
                ))}
                {problems.length > PROBLEMS_SHOWN ? (
                  <Text variant="caption" color="warningText">
                    {t.export.problemsMore(problems.length - PROBLEMS_SHOWN)}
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

          {many || nothingToWrite ? null : (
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
              {truncated ? (
                <Text variant="caption" color="textMuted">
                  {t.export.previewTruncated(
                    formatNumber(PREVIEW_CHARS),
                    formatNumber(only.text.length),
                  )}
                </Text>
              ) : null}
            </Column>
          )}

          {nothingToWrite ? null : (
            <Text variant="caption" color="textFaint">
              {t.export.hint}
            </Text>
          )}
        </Column>
      </Screen>

      {/* The actions stay pinned to the bottom third: the preview above them
          can be any length, and a surveyor should never have to scroll a
          file to reach the button that sends it. */}
      {nothingToWrite ? null : (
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
          {many ? (
            <Button
              label={t.export.downloadMany(
                payload ? files.length : areas.length,
              )}
              size="lg"
              fullWidth
              disabled={!payload || working}
              onPress={download}
            />
          ) : (
            <Column gap="md">
              {/* Stretched: on a narrow phone "Panoya Kopyala" wraps to two
                  lines, and its neighbour keeps the same height. */}
              <Row gap="md" align="stretch">
                <Button
                  label={t.export.copy}
                  variant="secondary"
                  labelLines={2}
                  disabled={!payload || working}
                  onPress={copy}
                  style={{ flex: 1 }}
                />
                <Button
                  label={t.export.download}
                  variant="secondary"
                  labelLines={2}
                  disabled={!payload || working}
                  onPress={download}
                  style={{ flex: 1 }}
                />
              </Row>
              <Button
                label={t.export.share}
                size="lg"
                fullWidth
                disabled={!payload || working}
                onPress={share}
              />
            </Column>
          )}
        </View>
      )}

      <Toast message={toastMessage} />
    </View>
  );
}
