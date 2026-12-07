import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type PropsWithChildren,
} from 'react';
import { StyleSheet } from 'react-native';
import MapView, { type Region } from 'react-native-maps';

import type { LatLng } from '@/lib/geo';
import type { MapType } from '@/types/domain';

import { regionAround, regionForPoints } from './mapRegion';

/** How long a programmatic camera move takes. Short, so panning feels direct. */
const ANIMATE_MS = 400;

export type MapCanvasHandle = {
  /** Centres the camera, keeping the current zoom. */
  centerOn: (coord: LatLng) => void;
  /** Frames every given coordinate. */
  fitTo: (coords: readonly LatLng[]) => void;
};

export type MapCanvasProps = PropsWithChildren<{
  mapType: MapType;
  /** Current fix; the camera follows it while `follow` is true. */
  fix: LatLng | null;
  /**
   * Where the phone was last seen. Frames the map once while the first fix
   * is awaited, so it opens on the surveyor's area, not the whole world.
   */
  approximate?: LatLng | null;
  /** Draw the OS blue dot and its accuracy circle. */
  showsUserLocation: boolean;
  /** When true the camera tracks `fix`. */
  follow: boolean;
  /** Fired when the surveyor pans or zooms by hand, so following can stop. */
  onUserGesture: () => void;
  /** Reserves room at the bottom so the native attribution clears our bar. */
  bottomPadding?: number;
  /** Room taken by overlays at the top, so the followed fix is not under them. */
  topPadding?: number;
  onPressMap?: () => void;
  /**
   * Frames these coordinates before the first paint. Used by the detail
   * screen, which has a finished polygon and no live fix to follow.
   */
  initialPoints?: readonly LatLng[];
}>;

/**
 * The project's only MapView. Deliberately uses each platform's default
 * provider — Apple Maps on iOS, the system map on Android — because
 * PROVIDER_GOOGLE needs a Google Cloud API key baked into a native build and
 * cannot be tested in Expo Go.
 */
export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(
  function MapCanvas(
    {
      mapType,
      fix,
      approximate = null,
      showsUserLocation,
      follow,
      onUserGesture,
      bottomPadding = 0,
      topPadding = 0,
      onPressMap,
      initialPoints,
      children,
    },
    ref,
  ) {
    const map = useRef<MapView | null>(null);
    // Already framed when the camera starts on a given polygon.
    const hasCentredOnce = useRef(
      initialPoints !== undefined && initialPoints.length > 0,
    );
    const hasUsedApproximate = useRef(false);

    // Android ignores a camera move made before the map has loaded, and the
    // last known position can arrive that early. Such a move waits here.
    const mapReady = useRef(false);
    const pendingCentre = useRef<LatLng | null>(null);

    const centerOn = useCallback((coord: LatLng) => {
      if (!mapReady.current) {
        pendingCentre.current = coord;
        return;
      }
      map.current?.animateToRegion(regionAround(coord), ANIMATE_MS);
    }, []);

    const handleMapReady = useCallback(() => {
      mapReady.current = true;
      const pending = pendingCentre.current;
      pendingCentre.current = null;
      if (pending) map.current?.animateToRegion(regionAround(pending), 0);
    }, []);

    const fitTo = useCallback((coords: readonly LatLng[]) => {
      const region = regionForPoints(coords);
      if (region) map.current?.animateToRegion(region, ANIMATE_MS);
    }, []);

    useImperativeHandle(ref, () => ({ centerOn, fitTo }), [centerOn, fitTo]);

    useEffect(() => {
      // Only until the first fix, which frames the surveyor again anyway.
      if (!approximate || hasCentredOnce.current || hasUsedApproximate.current) {
        return;
      }
      hasUsedApproximate.current = true;
      centerOn(approximate);
    }, [approximate, centerOn]);

    useEffect(() => {
      if (!fix) return;

      // The very first fix always frames the surveyor, even if they have
      // already panned, so the app never opens on an empty ocean view.
      if (!hasCentredOnce.current) {
        hasCentredOnce.current = true;
        centerOn(fix);
        return;
      }

      if (follow) {
        map.current?.animateCamera(
          { center: { latitude: fix.latitude, longitude: fix.longitude } },
          { duration: ANIMATE_MS },
        );
      }
    }, [fix, follow, centerOn]);

    const handleRegionChangeComplete = useCallback(
      (_region: Region, details: { isGesture?: boolean }) => {
        // `isGesture` is reported by Google Maps only, so a drag on iOS is
        // caught by onPanDrag below instead.
        if (details.isGesture === true) onUserGesture();
      },
      [onUserGesture],
    );

    return (
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={
          initialPoints ? (regionForPoints(initialPoints) ?? undefined) : undefined
        }
        mapType={mapType}
        showsUserLocation={showsUserLocation}
        // We draw our own recentre control, placed within one-handed reach.
        showsMyLocationButton={false}
        showsCompass={false}
        // The Android map toolbar opens Google Maps for directions, which is
        // never what a surveyor wants mid-measurement.
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        mapPadding={{ top: topPadding, right: 0, bottom: bottomPadding, left: 0 }}
        onMapReady={handleMapReady}
        onPanDrag={onUserGesture}
        onRegionChangeComplete={handleRegionChangeComplete}
        onPress={onPressMap}
      >
        {children}
      </MapView>
    );
  },
);
