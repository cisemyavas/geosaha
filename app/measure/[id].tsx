import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { Navigation, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ClosureCircle,
  GuideCard,
  MapCanvas,
  MeasurePolygon,
  PointMarkers,
  StartFlag,
  TrackPolyline,
  type MapCanvasHandle,
} from '@/components/map';
import { FreePanel, QuadPanel } from '@/components/measure';
import { Badge, Card, Column, IconButton, Row, Text } from '@/components/ui';
import { freeGuide, quadGuide, type GuideLocation } from '@/features/guide';
import {
  MOCK_LOCATION_ENABLED,
  useLocation,
  useWeakSignal,
} from '@/features/location';
import {
  describeIssue,
  MEASURE_CONFIG,
  useFreeMeasure,
  useQuadMeasure,
} from '@/features/measure';
import { useOffline } from '@/features/network';
import { t } from '@/i18n';
import { allPoints } from '@/lib/geo';
import { useDraftStore, useSettingsStore } from '@/store';
import { useTheme } from '@/theme';

export default function MeasureScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const map = useRef<MapCanvasHandle | null>(null);
  const { id } = useLocalSearchParams<{ id: string }>();

  // The surveyor is walking with the phone in hand and cannot keep tapping to
  // stop the screen locking mid-measurement.
  useKeepAwake();

  const mapType = useSettingsStore((state) => state.settings.mapType);
  const draft = useDraftStore((state) => state.draft);
  const discardDraft = useDraftStore((state) => state.discardDraft);
  const setSide = useDraftStore((state) => state.setSide);
  const { status, fix, approximate, waiting, canAskAgain, retry } = useLocation();
  const weak = useWeakSignal(MEASURE_CONFIG.accuracyThresholdM);
  const offline = useOffline();

  const mode = draft?.mode ?? 'quad';
  const phase = draft?.phase ?? 'ready';

  // Both hooks run on every render, as hooks must. Each acts only in its own
  // mode: the quad one through the actions its panel calls, the free one also
  // by recording the walk and pausing it while the app is in the background.
  const quad = useQuadMeasure();
  const free = useFreeMeasure();

  const [following, setFollowing] = useState(true);
  const [editingPoints, setEditingPoints] = useState(false);
  const [bottomHeight, setBottomHeight] = useState<number>(260);
  const [topHeight, setTopHeight] = useState<number>(0);

  const points = mode === 'free' ? free.points : quad.corners;
  const validation = mode === 'free' ? free.validation : quad.validation;

  // Areas of the region finished with Alan Ekle: drawn and framed with the
  // current one, but fixed, so only the area being measured has markers.
  const finishedParts = mode === 'free' ? free.finishedParts : quad.finishedParts;
  const regionPoints = useMemo(
    () =>
      finishedParts.length > 0
        ? [...allPoints({ parts: finishedParts }), ...points]
        : points,
    [finishedParts, points],
  );

  // One message at a time in the yellow card. A corrected corner order is
  // reported there too, as the spec requires, instead of in a pop-up.
  const location: GuideLocation = { status, canAskAgain, waiting, weak };
  const firstError = validation.errors[0];
  const guideInput = {
    location,
    offline,
    phase,
    editingPoints,
    blockingIssue:
      phase === 'review' && firstError ? describeIssue(firstError) : null,
    sideMissing: phase === 'review' && draft?.side === null,
  };
  const guide =
    mode === 'free'
      ? freeGuide({
          ...guideInput,
          sampling: free.progress !== null,
          settling: free.progress?.settling ?? false,
          pending: free.pending !== null,
          event: free.event,
          finishedParts: free.finishedParts.length,
          closure: free.closure,
          distanceToStartM: free.distanceToStartM,
        })
      : quadGuide({
          ...guideInput,
          sampling: quad.progress !== null,
          settling: quad.progress?.settling ?? false,
          pending: quad.pending !== null,
          event: quad.event,
          cornerCount: quad.corners.length,
          reordered: quad.reordered,
          finishedParts: quad.finishedParts.length,
        });
  const canCapture = status === 'ready' && fix !== null;

  // Frame the polygon when it closes, with every area of the region, so the
  // card's "2 alan haritada" is true on screen. Guarded by a ref so refitting
  // does not fight a surveyor dragging a point to correct it.
  const framedReview = useRef(false);
  useEffect(() => {
    if (phase !== 'review') {
      framedReview.current = false;
      return;
    }
    if (framedReview.current || points.length < 3) return;
    framedReview.current = true;
    map.current?.fitTo(regionPoints);
  }, [phase, points.length, regionPoints]);

  const recenter = useCallback(() => {
    setFollowing(true);
    if (fix) map.current?.centerOn(fix);
  }, [fix]);

  // The surveyor walks to the next area from here: the map follows again even
  // if it was panned to inspect the finished one.
  const addPart = mode === 'free' ? free.addPart : quad.addPart;
  const addPartAndFollow = useCallback(() => {
    setFollowing(true);
    addPart();
  }, [addPart]);

  const leave = useCallback(() => {
    Alert.alert(t.measure.exitTitle, t.measure.exitBody, [
      { text: t.measure.exitKeep, style: 'cancel' },
      { text: t.measure.exitConfirm, onPress: () => router.replace('/') },
    ]);
  }, []);

  const cancelMeasurement = useCallback(() => {
    Alert.alert(t.map.draftDeleteConfirmTitle, t.map.draftDeleteConfirmBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () => {
          discardDraft();
          router.replace('/');
        },
      },
    ]);
  }, [discardDraft]);

  // A draft can vanish under this screen: deleted from the map, or already
  // saved. A stale id can also arrive from a deep link, since only one draft
  // exists at a time. Either way the map beats an empty screen.
  const stale = !draft || (typeof id === 'string' && id !== draft.id);
  useEffect(() => {
    if (stale) router.replace('/');
  }, [stale]);

  if (!draft || stale) return null;

  const intersections = validation.errors.find(
    (issue) => issue.code === 'selfIntersecting',
  )?.intersections;

  const bottomOverlayTop = insets.bottom + theme.spacing.lg + bottomHeight;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <MapCanvas
        ref={map}
        mapType={mapType}
        fix={fix}
        approximate={approximate}
        showsUserLocation={status === 'ready'}
        follow={following && phase !== 'review'}
        onUserGesture={() => setFollowing(false)}
        bottomPadding={bottomOverlayTop}
        topPadding={topHeight}
      >
        {mode === 'free' ? <TrackPolyline track={draft.track} /> : null}

        {finishedParts.map((part) => (
          <MeasurePolygon key={part.id} points={part.points} mode={mode} closed />
        ))}

        {mode === 'free' && free.startPoint && phase !== 'review' ? (
          <ClosureCircle
            center={free.startPoint}
            radiusM={free.closure.effectiveRadiusM}
            allowed={free.closure.allowed}
          />
        ) : null}

        {/* While walking, the trail is the free-mode shape; the polygon only
            exists once the area is closed. */}
        {mode === 'quad' || phase === 'review' ? (
          <MeasurePolygon
            points={points}
            mode={mode}
            closed={phase === 'review'}
            intersections={intersections}
          />
        ) : null}

        <PointMarkers
          points={
            // The start point gets a flag of its own, so it is excluded here.
            mode === 'free'
              ? points.filter((point) => point.role !== 'start')
              : points
          }
          accuracyThresholdM={MEASURE_CONFIG.accuracyThresholdM}
          draggable={editingPoints}
          onMove={mode === 'free' ? free.movePoint : quad.movePoint}
        />

        {mode === 'free' && free.startPoint ? (
          <StartFlag point={free.startPoint} />
        ) : null}
      </MapCanvas>

      {/* Top: close, area name and mode, then the guide card. Measured so the
          followed position is centred in the map that is left visible. */}
      <Column
        gap="md"
        align="flex-start"
        onLayout={(event) =>
          setTopHeight(
            Math.round(event.nativeEvent.layout.y + event.nativeEvent.layout.height),
          )
        }
        style={{
          position: 'absolute',
          top: insets.top + theme.spacing.md,
          left: theme.spacing.lg,
          right: theme.spacing.lg,
        }}
      >
        <Row gap="md" style={{ alignSelf: 'stretch' }}>
          <IconButton
            icon={X}
            accessibilityLabel={t.measure.close}
            onPress={leave}
          />
          <Card
            variant="raised"
            padded={false}
            style={{
              flex: 1,
              paddingHorizontal: theme.spacing.lg,
              paddingVertical: theme.spacing.sm,
              justifyContent: 'center',
            }}
          >
            <Text variant="subheading" numberOfLines={1}>
              {draft.name}
            </Text>
          </Card>
          <Badge
            label={mode === 'quad' ? t.mode.quad : t.mode.free}
            tone={mode === 'quad' ? 'primary' : 'success'}
          />
        </Row>

        <View style={{ alignSelf: 'stretch' }}>
          <GuideCard guide={guide} onRetry={retry} />
        </View>

        {/* Development only: says the position is simulated. */}
        {MOCK_LOCATION_ENABLED ? (
          <Badge label={t.measure.mockBadge} tone="warning" />
        ) : null}
      </Column>

      <View
        style={{
          position: 'absolute',
          right: theme.spacing.lg,
          bottom: bottomOverlayTop + theme.spacing.md,
        }}
      >
        <IconButton
          icon={Navigation}
          accessibilityLabel={t.map.recenter}
          active={following}
          disabled={fix === null}
          onPress={recenter}
        />
      </View>

      {/* Fixed control panel. */}
      <Column
        gap="md"
        onLayout={(event) =>
          setBottomHeight(Math.round(event.nativeEvent.layout.height))
        }
        style={{
          position: 'absolute',
          left: theme.spacing.lg,
          right: theme.spacing.lg,
          bottom: insets.bottom + theme.spacing.lg,
        }}
      >
        {mode === 'free' ? (
          <FreePanel
            free={free}
            phase={phase}
            canCapture={canCapture}
            editingPoints={editingPoints}
            onToggleEditPoints={() => setEditingPoints((value) => !value)}
            onAddPart={addPartAndFollow}
            onCancel={cancelMeasurement}
            side={draft.side}
            onSideChange={setSide}
          />
        ) : (
          <QuadPanel
            quad={quad}
            phase={phase}
            canCapture={canCapture}
            editingPoints={editingPoints}
            onToggleEditPoints={() => setEditingPoints((value) => !value)}
            onAddPart={addPartAndFollow}
            onCancel={cancelMeasurement}
            side={draft.side}
            onSideChange={setSide}
          />
        )}
      </Column>
    </View>
  );
}
