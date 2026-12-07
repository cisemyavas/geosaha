import { router } from 'expo-router';
import { Layers, List, Navigation } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AreaPreviewCard,
  DraftResumeCard,
  GuideCard,
  LocationNotice,
  MapCanvas,
  SavedAreasLayer,
  type MapCanvasHandle,
} from '@/components/map';
import { Button, Column, IconButton, PillButton } from '@/components/ui';
import { mapGuide } from '@/features/guide';
import { useLocation } from '@/features/location';
import { useOffline } from '@/features/network';
import { t } from '@/i18n';
import { allPoints } from '@/lib/geo';
import { useAreasStore, useDraftStore, useSettingsStore } from '@/store';
import { useTheme } from '@/theme';
import type { Area, MapType } from '@/types/domain';

/** Cycle order for the map-type control. */
const MAP_TYPES: readonly MapType[] = ['hybrid', 'satellite', 'standard'];

const MAP_TYPE_LABEL: Record<MapType, string> = {
  hybrid: t.map.mapTypeHybrid,
  satellite: t.map.mapTypeSatellite,
  standard: t.map.mapTypeStandard,
};

export default function MapScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const map = useRef<MapCanvasHandle | null>(null);

  const mapType = useSettingsStore((state) => state.settings.mapType);
  const setSetting = useSettingsStore((state) => state.setSetting);
  const areas = useAreasStore((state) => state.areas);
  const draft = useDraftStore((state) => state.draft);
  const discardDraft = useDraftStore((state) => state.discardDraft);

  const { status, fix, approximate, waiting, retry, canAskAgain } = useLocation();
  const offline = useOffline();
  // Weak signal is a measuring concern; the map only reports the search.
  const guide = mapGuide({ status, canAskAgain, waiting, weak: false }, offline);

  const [following, setFollowing] = useState(true);
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [bottomHeight, setBottomHeight] = useState<number>(
    theme.sizes.primaryAction,
  );
  const [topHeight, setTopHeight] = useState<number>(0);

  const selectedArea = useMemo(
    () => areas.find((area) => area.id === selectedAreaId) ?? null,
    [areas, selectedAreaId],
  );

  const stopFollowing = useCallback(() => setFollowing(false), []);

  const recenter = useCallback(() => {
    setFollowing(true);
    if (fix) map.current?.centerOn(fix);
  }, [fix]);

  const cycleMapType = useCallback(() => {
    const index = MAP_TYPES.indexOf(mapType);
    const next = MAP_TYPES[(index + 1) % MAP_TYPES.length] ?? 'hybrid';
    setSetting('mapType', next);
  }, [mapType, setSetting]);

  const confirmDiscardDraft = useCallback(() => {
    Alert.alert(t.map.draftDeleteConfirmTitle, t.map.draftDeleteConfirmBody, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.common.delete, style: 'destructive', onPress: discardDraft },
    ]);
  }, [discardDraft]);

  const selectArea = useCallback((area: Area) => {
    setSelectedAreaId(area.id);
    map.current?.fitTo(allPoints(area));
  }, []);

  // The bottom overlay changes height — a resume card is much taller than the
  // measure button — so it is measured, and the map padding and the side
  // controls both sit above whatever is actually there.
  const bottomOverlayTop = insets.bottom + theme.spacing.lg + bottomHeight;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <MapCanvas
        ref={map}
        mapType={mapType}
        fix={fix}
        approximate={approximate}
        showsUserLocation={status === 'ready'}
        follow={following}
        onUserGesture={stopFollowing}
        bottomPadding={bottomOverlayTop}
        topPadding={topHeight}
        onPressMap={() => setSelectedAreaId(null)}
      >
        <SavedAreasLayer
          areas={areas}
          selectedId={selectedAreaId}
          onSelect={selectArea}
        />
      </MapCanvas>

      {/* Top overlay: the way to the saved areas, then the guide card when
          the location is still being found or the internet is down. */}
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
        <PillButton
          icon={List}
          label={t.map.areasCount(areas.length)}
          accessibilityLabel={`${t.map.areasButton}, ${t.map.areasCount(areas.length)}`}
          onPress={() => router.push('/areas')}
        />
        {guide.message ? (
          <View style={{ alignSelf: 'stretch' }}>
            <GuideCard guide={guide} onRetry={retry} />
          </View>
        ) : null}
      </Column>

      {/* Map controls sit low on the right, inside one-handed thumb reach. */}
      <Column
        gap="md"
        style={{
          position: 'absolute',
          right: theme.spacing.lg,
          bottom: bottomOverlayTop + theme.spacing.md,
        }}
      >
        <IconButton
          icon={Layers}
          accessibilityLabel={`${t.map.mapType}: ${MAP_TYPE_LABEL[mapType]}`}
          onPress={cycleMapType}
        />
        <IconButton
          icon={Navigation}
          accessibilityLabel={t.map.recenter}
          active={following}
          disabled={fix === null}
          onPress={recenter}
        />
      </Column>

      {/* Bottom overlay: at most one card, then the primary action. */}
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
        <LocationNotice
          status={status}
          canAskAgain={canAskAgain}
          onRetry={retry}
        />

        {draft ? (
          <DraftResumeCard
            draft={draft}
            onResume={() =>
              router.push({
                pathname: '/measure/[id]',
                params: { id: draft.id },
              })
            }
            onDelete={confirmDiscardDraft}
          />
        ) : selectedArea ? (
          <AreaPreviewCard
            area={selectedArea}
            onOpen={() =>
              router.push({
                pathname: '/areas/[id]',
                params: { id: selectedArea.id },
              })
            }
            onDismiss={() => setSelectedAreaId(null)}
          />
        ) : (
          <Button
            label={t.map.newMeasurement}
            size="action"
            fullWidth
            onPress={() => router.push('/measure/new')}
            style={{
              borderRadius: theme.radius.sheet,
              ...theme.elevation.floating,
            }}
          />
        )}
      </Column>
    </View>
  );
}
