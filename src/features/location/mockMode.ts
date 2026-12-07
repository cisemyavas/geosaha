/**
 * Developer fake-location mode, for testing free mode indoors.
 *
 * On only when the app runs in development and `.env.local` holds
 * `EXPO_PUBLIC_MOCK_LOCATION=1`. A release build is never in development, so
 * a field phone cannot end up measuring a synthetic walk.
 *
 * Read with dot notation on purpose: Expo inlines the value into the bundle
 * only for that exact form.
 */
export const MOCK_LOCATION_ENABLED =
  __DEV__ && process.env.EXPO_PUBLIC_MOCK_LOCATION === '1';
