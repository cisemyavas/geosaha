import type {
  LocationErrorCallback,
  LocationObject,
  LocationPermissionResponse,
  LocationProviderStatus,
} from 'expo-location';

import { MAX_STALE_IN_A_ROW } from '../freshness';
import {
  createLocationSession,
  type LocationApi,
  type LocationSessionEvents,
} from '../session';
import type { LiveFix, LocationStatus } from '../useLiveLocation';

jest.mock('expo-location', () => ({ Accuracy: { BestForNavigation: 6 } }));

const NOW = 1_764_752_045_000;

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Lets every pending promise chain run to its next real wait. */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function permission(
  overrides: Partial<LocationPermissionResponse> = {},
): LocationPermissionResponse {
  return {
    granted: true,
    canAskAgain: true,
    status: 'granted',
    expires: 'never',
    android: { accuracy: 'fine' },
    ...overrides,
  } as LocationPermissionResponse;
}

function providers(networkAvailable: boolean): LocationProviderStatus {
  return {
    locationServicesEnabled: true,
    backgroundModeEnabled: true,
    gpsAvailable: true,
    networkAvailable,
    passiveAvailable: true,
  };
}

function reading(latitude: number, timestamp = NOW): LocationObject {
  return {
    timestamp,
    coords: {
      latitude,
      longitude: 32.85,
      accuracy: 4,
      altitude: 900,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
  };
}

type Watch = {
  callback: (location: LocationObject) => void;
  onError?: LocationErrorCallback;
  removed: boolean;
};

/** A phone with location on and permission given, unless a test says otherwise. */
function fakePhone(overrides: Partial<LocationApi> = {}) {
  const watches: Watch[] = [];
  const api: jest.Mocked<LocationApi> = {
    requestForegroundPermissionsAsync: jest.fn(async () => permission()),
    getForegroundPermissionsAsync: jest.fn(async () => permission()),
    hasServicesEnabledAsync: jest.fn(async () => true),
    getProviderStatusAsync: jest.fn(async () => providers(true)),
    enableNetworkProviderAsync: jest.fn(async () => undefined),
    getLastKnownPositionAsync: jest.fn(async () => null),
    watchPositionAsync: jest.fn(async (_options, callback, onError) => {
      const watch: Watch = { callback, onError, removed: false };
      watches.push(watch);
      return {
        remove: () => {
          watch.removed = true;
        },
      };
    }),
    ...overrides,
  } as jest.Mocked<LocationApi>;
  const live = () => watches.filter((watch) => !watch.removed);
  return { api, watches, live };
}

function recorder() {
  const statuses: LocationStatus[] = [];
  const fixes: (LiveFix | null)[] = [];
  const approximate: { latitude: number; longitude: number }[] = [];
  const events: LocationSessionEvents = {
    onStatus: (status) => statuses.push(status),
    onCanAskAgain: () => undefined,
    onFix: (fix) => fixes.push(fix),
    onApproximate: (coord) => approximate.push(coord),
  };
  return { events, statuses, fixes, approximate, last: () => statuses.at(-1) };
}

function startSession(
  phone: ReturnType<typeof fakePhone>,
  platform = 'android',
) {
  const log = recorder();
  const session = createLocationSession(phone.api, platform, log.events, () => NOW);
  session.start();
  return { session, log };
}

describe('createLocationSession', () => {
  it('starts the receiver without waiting on Google’s accuracy dialog', async () => {
    const phone = fakePhone();
    const { log } = startSession(phone);
    await flush();

    expect(log.last()).toBe('ready');
    expect(phone.api.watchPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mayShowUserSettingsDialog: false }),
      expect.any(Function),
      expect.any(Function),
    );
  });

  it('passes fresh readings on as the fix', async () => {
    const phone = fakePhone();
    const { log } = startSession(phone);
    await flush();

    phone.live()[0]?.callback(reading(39.92));

    expect(log.fixes).toEqual([
      {
        latitude: 39.92,
        longitude: 32.85,
        accuracyM: 4,
        altitudeM: 900,
        timestamp: NOW,
      },
    ]);
  });

  it('drops a cached reading but gives in after a run of them', async () => {
    const phone = fakePhone();
    const { log } = startSession(phone);
    await flush();

    const stale = reading(39.92, NOW - 5 * 60_000);
    for (let i = 0; i < MAX_STALE_IN_A_ROW; i += 1) phone.live()[0]?.callback(stale);
    expect(log.fixes).toEqual([]);

    phone.live()[0]?.callback(stale);
    expect(log.fixes).toHaveLength(1);
  });

  it('says so when the receiver will not start, instead of searching forever', async () => {
    const phone = fakePhone({
      watchPositionAsync: jest.fn(async () => {
        throw new Error('Location request failed due to unsatisfied device settings');
      }),
    });
    const { log } = startSession(phone);
    await flush();

    expect(log.last()).toBe('unavailable');
  });

  describe('Google Location Accuracy (Android)', () => {
    it('is offered once while the receiver already runs', async () => {
      const dialog = deferred<void>();
      const phone = fakePhone({
        getProviderStatusAsync: jest.fn(async () => providers(false)),
        enableNetworkProviderAsync: jest.fn(() => dialog.promise),
      });
      const { session, log } = startSession(phone);
      await flush();

      expect(log.last()).toBe('ready');
      expect(phone.live()).toHaveLength(1);
      expect(phone.api.enableNetworkProviderAsync).toHaveBeenCalledTimes(1);

      // The dialog pauses the app; it comes back after the answer.
      session.stop();
      session.resume();
      dialog.resolve();
      await flush();

      expect(phone.live()).toHaveLength(1);
      expect(phone.api.enableNetworkProviderAsync).toHaveBeenCalledTimes(1);
    });

    it('is not offered when network positioning is already on', async () => {
      const phone = fakePhone();
      startSession(phone);
      await flush();

      expect(phone.api.enableNetworkProviderAsync).not.toHaveBeenCalled();
    });

    it('is never offered on an iPhone', async () => {
      const phone = fakePhone({
        getProviderStatusAsync: jest.fn(async () => providers(false)),
      });
      startSession(phone, 'ios');
      await flush();

      expect(phone.api.enableNetworkProviderAsync).not.toHaveBeenCalled();
    });
  });

  describe('location switched off', () => {
    it('is switched on with Google’s one-tap dialog on Android', async () => {
      const phone = fakePhone({
        hasServicesEnabledAsync: jest
          .fn()
          .mockResolvedValueOnce(false)
          .mockResolvedValue(true),
      });
      const { log } = startSession(phone);
      await flush();

      expect(phone.api.enableNetworkProviderAsync).toHaveBeenCalledTimes(1);
      expect(log.last()).toBe('ready');
      expect(phone.live()).toHaveLength(1);
    });

    it('asks again only when the surveyor taps the button', async () => {
      const phone = fakePhone({ hasServicesEnabledAsync: jest.fn(async () => false) });
      const { session, log } = startSession(phone);
      await flush();
      expect(log.last()).toBe('servicesOff');

      // The app's own periodic check must not keep showing the dialog.
      session.resume();
      await flush();
      expect(phone.api.enableNetworkProviderAsync).toHaveBeenCalledTimes(1);

      session.retry();
      await flush();
      expect(phone.api.enableNetworkProviderAsync).toHaveBeenCalledTimes(2);
    });

    it('starts as soon as a check finds it switched on', async () => {
      const services = jest.fn(async () => false);
      const phone = fakePhone({ hasServicesEnabledAsync: services });
      const { session, log } = startSession(phone);
      await flush();
      expect(log.last()).toBe('servicesOff');

      services.mockResolvedValue(true);
      session.resume();
      await flush();

      expect(log.last()).toBe('ready');
      expect(phone.live()).toHaveLength(1);
    });

    it('only reports it on an iPhone, which has no such dialog', async () => {
      const phone = fakePhone({ hasServicesEnabledAsync: jest.fn(async () => false) });
      const { log } = startSession(phone, 'ios');
      await flush();

      expect(phone.api.enableNetworkProviderAsync).not.toHaveBeenCalled();
      expect(log.last()).toBe('servicesOff');
    });

    it('stops the receiver when location is switched off while it runs', async () => {
      const services = jest.fn(async () => true);
      const phone = fakePhone({ hasServicesEnabledAsync: services });
      const { log } = startSession(phone);
      await flush();

      services.mockResolvedValue(false);
      phone.live()[0]?.onError?.('Location is unavailable');
      await flush();

      expect(log.last()).toBe('servicesOff');
      expect(phone.live()).toHaveLength(0);
      expect(log.fixes.at(-1)).toBeNull();
    });
  });

  describe('system dialogs that pause the app', () => {
    /**
     * Android opens its permission screen for every request, even when the
     * answer is already yes, and the app is paused and resumed around it.
     * This phone does the same: each request stops and resumes the session.
     */
    function pausingPhone(grantedFrom: 'start' | 'prompt') {
      let granted = grantedFrom === 'start';
      const holder: { session?: ReturnType<typeof createLocationSession> } = {};
      const phone = fakePhone({
        getForegroundPermissionsAsync: jest.fn(async () =>
          permission({ granted }),
        ),
        requestForegroundPermissionsAsync: jest.fn(async () => {
          // The screen opens a moment after the request.
          await flush();
          holder.session?.stop();
          granted = true;
          holder.session?.resume();
          return permission({ granted });
        }),
      });
      const log = recorder();
      holder.session = createLocationSession(phone.api, 'android', log.events, () => NOW);
      return { phone, log, session: holder.session };
    }

    it('never ask for a permission that is already given', async () => {
      // The old code asked on every start; each ask paused the app, the
      // pause restarted the session, and the restart asked again.
      const { phone, log, session } = pausingPhone('start');
      session.start();
      await flush();
      await flush();

      expect(phone.api.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
      expect(phone.api.watchPositionAsync).toHaveBeenCalledTimes(1);
      expect(phone.live()).toHaveLength(1);
      expect(log.last()).toBe('ready');
    });

    it('settle on one receiver after the first-launch prompt', async () => {
      const { phone, log, session } = pausingPhone('prompt');
      session.start();
      for (let i = 0; i < 5; i += 1) await flush();

      expect(phone.api.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(phone.api.watchPositionAsync).toHaveBeenCalledTimes(1);
      expect(phone.live()).toHaveLength(1);
      expect(log.last()).toBe('ready');
    });

    it('show the permission prompt once and leave exactly one receiver', async () => {
      const prompt = deferred<LocationPermissionResponse>();
      const phone = fakePhone({
        getForegroundPermissionsAsync: jest
          .fn()
          .mockResolvedValueOnce(permission({ granted: false }))
          .mockResolvedValue(permission()),
        requestForegroundPermissionsAsync: jest.fn(() => prompt.promise),
      });
      const { session, log } = startSession(phone);
      await flush();

      // Android reports the prompt as a trip to the background and back.
      session.stop();
      session.resume();
      prompt.resolve(permission());
      await flush();

      expect(phone.api.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(phone.live()).toHaveLength(1);
      expect(log.last()).toBe('ready');
    });

    it('ask again when the surveyor taps the button after a refusal', async () => {
      const refused = permission({ granted: false });
      const phone = fakePhone({
        getForegroundPermissionsAsync: jest.fn(async () => refused),
        requestForegroundPermissionsAsync: jest.fn(async () => refused),
      });
      const { session } = startSession(phone);
      await flush();

      session.retry();
      await flush();

      expect(phone.api.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(2);
    });

    it('send to Settings, without a prompt, once Android stops asking', async () => {
      const blocked = permission({ granted: false, canAskAgain: false });
      const phone = fakePhone({
        getForegroundPermissionsAsync: jest.fn(async () => blocked),
      });
      const { log } = startSession(phone);
      await flush();

      expect(phone.api.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
      expect(log.last()).toBe('denied');
    });

    it('do not prompt a second time after a refusal', async () => {
      const phone = fakePhone({
        requestForegroundPermissionsAsync: jest.fn(async () =>
          permission({ granted: false }),
        ),
        getForegroundPermissionsAsync: jest.fn(async () =>
          permission({ granted: false }),
        ),
      });
      const { session, log } = startSession(phone);
      await flush();

      session.stop();
      session.resume();
      await flush();

      expect(phone.api.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(log.last()).toBe('denied');
    });

    it('remove a receiver that finished starting after the app was left', async () => {
      const starting = deferred<{ remove: () => void }>();
      const remove = jest.fn();
      const phone = fakePhone({ watchPositionAsync: jest.fn(() => starting.promise) });
      const { session } = startSession(phone);
      await flush();

      session.stop();
      starting.resolve({ remove });
      await flush();

      expect(remove).toHaveBeenCalledTimes(1);
    });
  });

  it('forgets the fix when the app is left', async () => {
    const phone = fakePhone();
    const { session, log } = startSession(phone);
    await flush();
    phone.live()[0]?.callback(reading(39.92));

    session.stop();

    expect(log.fixes.at(-1)).toBeNull();
    expect(phone.live()).toHaveLength(0);
  });

  it('does not start again on return when a receiver already runs', async () => {
    const phone = fakePhone();
    const { session } = startSession(phone);
    await flush();

    session.resume();
    await flush();

    expect(phone.api.watchPositionAsync).toHaveBeenCalledTimes(1);
  });

  it('frames the map on the last known position without calling it a fix', async () => {
    const phone = fakePhone({
      getLastKnownPositionAsync: jest.fn(async () => reading(39.9, NOW - 3_600_000)),
    });
    const { log } = startSession(phone);
    await flush();

    expect(log.approximate).toEqual([{ latitude: 39.9, longitude: 32.85 }]);
    expect(log.fixes).toEqual([]);
  });

  it('reports approximate-only permission', async () => {
    const phone = fakePhone({
      getForegroundPermissionsAsync: jest.fn(async () =>
        permission({ android: { accuracy: 'coarse' } }),
      ),
    });
    const { log } = startSession(phone);
    await flush();

    expect(log.last()).toBe('coarseOnly');
    expect(phone.api.watchPositionAsync).not.toHaveBeenCalled();
  });

  it('goes quiet for good once disposed', async () => {
    const check = deferred<LocationPermissionResponse>();
    const phone = fakePhone({
      getForegroundPermissionsAsync: jest.fn(() => check.promise),
    });
    const { session, log } = startSession(phone);
    await flush();

    session.dispose();
    check.resolve(permission());
    await flush();

    expect(log.statuses).toEqual([]);
    expect(phone.api.watchPositionAsync).not.toHaveBeenCalled();
  });
});
