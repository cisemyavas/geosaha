import {
  Accuracy,
  type LocationErrorCallback,
  type LocationObject,
  type LocationOptions,
  type LocationPermissionResponse,
  type LocationProviderStatus,
  type LocationSubscription,
} from 'expo-location';

import type { LatLng } from '@/lib/geo';

import { isFreshReading } from './freshness';
import type { LiveFix, LocationStatus } from './useLiveLocation';

/** The parts of expo-location the session uses, so tests can stand in for the phone. */
export type LocationApi = {
  requestForegroundPermissionsAsync: () => Promise<LocationPermissionResponse>;
  getForegroundPermissionsAsync: () => Promise<LocationPermissionResponse>;
  hasServicesEnabledAsync: () => Promise<boolean>;
  getProviderStatusAsync: () => Promise<LocationProviderStatus>;
  enableNetworkProviderAsync: () => Promise<void>;
  getLastKnownPositionAsync: () => Promise<LocationObject | null>;
  watchPositionAsync: (
    options: LocationOptions,
    callback: (location: LocationObject) => void,
    errorHandler?: LocationErrorCallback,
  ) => Promise<LocationSubscription>;
};

export type LocationSessionEvents = {
  onStatus: (status: LocationStatus) => void;
  onCanAskAgain: (canAskAgain: boolean) => void;
  /** A usable reading, or null when the last one must be forgotten. */
  onFix: (fix: LiveFix | null) => void;
  /** Where the phone was last seen, for framing the map only. */
  onApproximate: (coord: LatLng) => void;
};

export type LocationSession = {
  /** Starts from scratch, replacing anything running or starting. */
  start: () => void;
  /** Starts only if nothing is running or starting: for a return to the app. */
  resume: () => void;
  /** Stops the receiver and forgets the fix: for a trip out of the app. */
  stop: () => void;
  /** The surveyor's own tap: every system dialog may be shown again. */
  retry: () => void;
  /** Stops for good, without another event. */
  dispose: () => void;
};

export const WATCH_OPTIONS: LocationOptions = {
  // The top level: on iPhone it also folds in motion-sensor data. It costs
  // battery, which a measuring session can afford.
  accuracy: Accuracy.BestForNavigation,
  // timeInterval is Android-only; distanceInterval 0 asks iOS for every fix
  // the receiver produces.
  timeInterval: 1000,
  distanceInterval: 0,
  // By default Android holds the receiver back behind Google's "Location
  // Accuracy" dialog and never starts it if that dialog is declined, which
  // left the app searching forever. GPS works without that setting, so the
  // receiver starts at once and the dialog is offered separately.
  mayShowUserSettingsDialog: false,
};

/**
 * The app's one location receiver and the steps before it: permission,
 * location switched on, then the readings.
 *
 * On Android every system dialog (permission, location, accuracy) pauses the
 * app, which reports that as going to the background. The session therefore
 * stops and starts again around each one. A generation number makes sure a
 * start overtaken that way never adds a second receiver, and each dialog is
 * shown at most once until the surveyor taps the card's button. No start
 * opens a dialog that is not needed, or the pause it causes would restart
 * the session in a loop.
 */
export function createLocationSession(
  api: LocationApi,
  platform: string,
  events: LocationSessionEvents,
  now: () => number = Date.now,
): LocationSession {
  const isAndroid = platform === 'android';

  let generation = 0;
  let starting = false;
  let disposed = false;
  let subscription: LocationSubscription | null = null;

  let askedPermission = false;
  let askedServices = false;
  let askedAccuracy = false;

  const halt = () => {
    generation += 1;
    starting = false;
    subscription?.remove();
    subscription = null;
  };

  const isCurrent = (id: number) => !disposed && generation === id;

  /** Location switched off while the receiver runs. */
  const recheckServices = async (id: number) => {
    const on = await api.hasServicesEnabledAsync().catch(() => true);
    if (!isCurrent(id) || on) return;
    halt();
    events.onFix(null);
    events.onStatus('servicesOff');
  };

  const run = async (id: number) => {
    const alive = () => isCurrent(id);
    const finish = (status: LocationStatus) => {
      if (!alive()) return;
      starting = false;
      events.onStatus(status);
    };

    try {
      // Read first; ask only when it is missing. On Android a request opens
      // the system's permission screen even when the answer is already yes,
      // which pauses the app for a moment. When every start asked, each
      // pause stopped the receiver and the restart asked again: the receiver
      // was added and removed several times a second and no fix ever arrived
      // (seen in `dumpsys location` on a Redmi Note 15 Pro, HyperOS 3).
      let permission = await api.getForegroundPermissionsAsync();
      if (!alive()) return;
      if (!permission.granted && permission.canAskAgain && !askedPermission) {
        // Only once: a start after the prompt closes reads the answer.
        askedPermission = true;
        permission = await api.requestForegroundPermissionsAsync();
        if (!alive()) return;
      }

      events.onCanAskAgain(permission.canAskAgain);
      if (!permission.granted) return finish('denied');

      // Both platforms let the user grant approximate location only, which
      // can be off by kilometres and is useless for marking a parcel corner.
      if (
        permission.android?.accuracy === 'coarse' ||
        permission.ios?.accuracy === 'reduced'
      ) {
        return finish('coarseOnly');
      }

      let servicesOn = await api.hasServicesEnabledAsync();
      if (!alive()) return;
      if (!servicesOn && isAndroid && !askedServices) {
        askedServices = true;
        // Google's one-tap dialog switches location on, no trip to Settings.
        await api.enableNetworkProviderAsync().catch(() => undefined);
        if (!alive()) return;
        servicesOn = await api.hasServicesEnabledAsync();
        if (!alive()) return;
      }
      if (!servicesOn) return finish('servicesOff');

      events.onStatus('ready');

      // Frames the map right away while the first fix is on its way.
      void api
        .getLastKnownPositionAsync()
        .then((last) => {
          if (alive() && last) {
            events.onApproximate({
              latitude: last.coords.latitude,
              longitude: last.coords.longitude,
            });
          }
        })
        .catch(() => undefined);

      let staleInARow = 0;
      const watch = await api.watchPositionAsync(
        WATCH_OPTIONS,
        (reading) => {
          if (!alive()) return;
          if (!isFreshReading(reading.timestamp, now(), staleInARow)) {
            staleInARow += 1;
            return;
          }
          staleInARow = 0;
          events.onFix({
            latitude: reading.coords.latitude,
            longitude: reading.coords.longitude,
            accuracyM: reading.coords.accuracy,
            altitudeM: reading.coords.altitude,
            timestamp: reading.timestamp,
          });
        },
        () => {
          if (alive()) void recheckServices(id);
        },
      );
      if (!alive()) {
        // The app was left while the receiver was starting.
        watch.remove();
        return;
      }
      subscription = watch;
      starting = false;

      // Wi-Fi and mobile network positioning give a first fix in a second or
      // two instead of a cold GPS search. Offered once, never waited on.
      if (isAndroid && !askedAccuracy) {
        const provider = await api.getProviderStatusAsync().catch(() => null);
        if (alive() && provider && !provider.networkAvailable && !askedAccuracy) {
          askedAccuracy = true;
          void api.enableNetworkProviderAsync().catch(() => undefined);
        }
      }
    } catch {
      if (!alive()) return;
      subscription?.remove();
      subscription = null;
      starting = false;
      events.onStatus('unavailable');
    }
  };

  const start = () => {
    if (disposed) return;
    halt();
    starting = true;
    void run(generation);
  };

  return {
    start,
    resume: () => {
      if (disposed || starting || subscription) return;
      start();
    },
    stop: () => {
      if (disposed) return;
      halt();
      // A position from before the app was left is not where the phone is
      // now; nothing may be measured from it after coming back.
      events.onFix(null);
    },
    retry: () => {
      askedPermission = false;
      askedServices = false;
      askedAccuracy = false;
      start();
    },
    dispose: () => {
      halt();
      disposed = true;
    },
  };
}
