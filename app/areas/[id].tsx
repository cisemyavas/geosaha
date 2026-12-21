import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PointsTable } from '@/components/area';
import {
  MapCanvas,
  MeasurePolygon,
  PointMarkers,
  StartFlag,
  TrackPolyline,
} from '@/components/map';
import {
  Button,
  Card,
  Column,
  IconButton,
  Row,
  Screen,
  ScreenHeader,
  Text,
  Toast,
} from '@/components/ui';
import { useAreaTrack } from '@/features/areas';
import { hapticSuccess, MEASURE_CONFIG } from '@/features/measure';
import { useToast } from '@/hooks';
import { t } from '@/i18n';
import { formatCoordinatePlain } from '@/lib/format';
import { allPoints } from '@/lib/geo';
import { useAreasStore, useSettingsStore } from '@/store';
import { useTheme } from '@/theme';
import type { Point } from '@/types/domain';

/** Tall enough to read the shape, short enough to show the first points too. */
const MAP_HEIGHT = 320;

export default function AreaDetailScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mapType = useSettingsStore((state) => state.settings.mapType);
  const areas = useAreasStore((state) => state.areas);
  const removeAreas = useAreasStore((state) => state.removeAreas);
  const movePoint = useAreasStore((state) => state.movePoint);
  const toast = useToast();

  const [editingPoints, setEditingPoints] = useState(false);
  // Measured, so the scroll can end exactly above the pinned export bar.
  const [barHeight, setBarHeight] = useState<number>(0);

  const area = useMemo(
    () => areas.find((entry) => entry.id === id) ?? null,
    [areas, id],
  );
  const track = useAreaTrack(area);

  const copyPoint = useCallback(
    (point: Point) => {
      void Clipboard.setStringAsync(
        formatCoordinatePlain(point.latitude, point.longitude),
      );
      hapticSuccess();
      toast.show(t.detail.copied);
    },
    [toast],
  );

  const confirmDelete = useCallback(() => {
    if (!area) return;
    Alert.alert(t.detail.deleteConfirmTitle, t.detail.deleteConfirmBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () => {
          removeAreas([area.id]);
          router.replace('/areas');
        },
      },
    ]);
  }, [area, removeAreas]);

  if (!area) {
    return (
      <Screen>
        <ScreenHeader title={t.detail.title} onBack={() => router.back()} />
        <Card variant="raised" style={{ marginTop: theme.spacing.lg }}>
          <Column gap="lg" align="flex-start">
            <Text variant="heading">{t.detail.notFoundTitle}</Text>
            <Text variant="body" color="textMuted">
              {t.detail.notFoundBody}
            </Text>
            <Button
              label={t.detail.backToList}
              variant="secondary"
              fullWidth
              onPress={() => router.replace('/areas')}
            />
          </Column>
        </Card>
      </Screen>
    );
  }

  const points = allPoints(area);
  // Each free-mode area of a region has its own start point and flag.
  const startPoints = points.filter((point) => point.role === 'start');
  const manyParts = area.parts.length > 1;

  return (
    <View style={{ flex: 1 }}>
      <Screen scroll style={{ paddingBottom: barHeight + theme.spacing.xxl }}>
        <ScreenHeader
          title={area.name}
          subtitle={t.detail.title}
          onBack={() => router.back()}
          right={
            <Row gap="sm">
              <IconButton
                icon={Pencil}
                variant="plain"
                accessibilityLabel={t.detail.editInfo}
                onPress={() =>
                  router.push({
                    pathname: '/areas/[id]/edit',
                    params: { id: area.id },
                  })
                }
              />
              <IconButton
                icon={Trash2}
                variant="plain"
                accessibilityLabel={t.detail.delete}
                onPress={confirmDelete}
              />
            </Row>
          }
        />

        <Column gap="xxl" style={{ paddingTop: theme.spacing.sm }}>
          {/* The map is not full screen here: the points below are what the
              surveyor checks and copies, and they must stay in reach. */}
          <View
            style={{
              height: MAP_HEIGHT,
              borderRadius: theme.radius.card,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <MapCanvas
              mapType={mapType}
              fix={null}
              showsUserLocation={false}
              follow={false}
              onUserGesture={() => undefined}
              initialPoints={points}
            >
              <TrackPolyline track={track} />
              {area.parts.map((part) => (
                <MeasurePolygon
                  key={part.id}
                  points={part.points}
                  mode={area.mode}
                  closed
                />
              ))}
              <PointMarkers
                points={points.filter((point) => point.role !== 'start')}
                accuracyThresholdM={MEASURE_CONFIG.accuracyThresholdM}
                draggable={editingPoints}
                onMove={(pointId, latitude, longitude) =>
                  movePoint(area.id, pointId, latitude, longitude)
                }
              />
              {startPoints.map((point) => (
                <StartFlag key={point.id} point={point} />
              ))}
            </MapCanvas>
          </View>

          <Column gap="md">
            <Row gap="md" justify="space-between" align="center">
              <Text variant="subheading" style={{ flex: 1 }}>
                {t.detail.pointsTitle}
              </Text>
              <Button
                label={
                  editingPoints ? t.detail.editPointsOn : t.detail.editPoints
                }
                variant="secondary"
                onPress={() => setEditingPoints((value) => !value)}
              />
            </Row>

            {editingPoints ? (
              <Card variant="raised">
                <Text variant="callout" color="textMuted" align="center">
                  {t.detail.editPointsHint}
                </Text>
              </Card>
            ) : null}

            {/* One table per part, each numbered from 1 like its ring in the
                exported file. */}
            {area.parts.map((part, index) => (
              <Column key={part.id} gap="sm">
                {manyParts ? (
                  <Text variant="label" color="textMuted">
                    {t.detail.partTitle(index + 1)}
                  </Text>
                ) : null}
                <PointsTable
                  points={part.points}
                  accuracyThresholdM={MEASURE_CONFIG.accuracyThresholdM}
                  onCopy={copyPoint}
                />
              </Column>
            ))}
          </Column>

          {/* Free-mode records saved before the track was kept have none to
              draw; said plainly rather than leaving the surveyor to wonder. */}
          {area.mode === 'free' && area.trackPointCount === 0 ? (
            <Text variant="caption" color="textFaint">
              {t.detail.trackMissing}
            </Text>
          ) : null}
        </Column>
      </Screen>

      {/* Pinned, because the page is long and sharing the file onward
          is the reason the surveyor opened it. */}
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
        <Button
          label={t.detail.export}
          size="lg"
          fullWidth
          onPress={() =>
            router.push({ pathname: '/export', params: { ids: area.id } })
          }
        />
      </View>

      <Toast message={toast.message} />
    </View>
  );
}
