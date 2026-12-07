import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * The configuration lives in app.json. This file adds what react-native-maps
 * needs on Android: the Google Maps key, read from the EAS environment
 * variable GOOGLE_MAPS_ANDROID_API_KEY so the key is never written into the
 * code, and a release build setting explained below. Expo Go brings its own
 * key, and iOS uses Apple Maps.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const { name, slug } = config;
  if (!name || !slug) {
    throw new Error('app.json must set expo.name and expo.slug.');
  }

  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  // Without the key the Android map cannot load, so the build stops here
  // instead of producing a broken APK. EAS sets EAS_BUILD_PLATFORM only on
  // its build servers, so local commands and Expo Go are unaffected.
  if (process.env.EAS_BUILD_PLATFORM === 'android' && !mapsKey) {
    throw new Error(
      'GOOGLE_MAPS_ANDROID_API_KEY is not set. Add it with `eas env:set` to the environment the build profile uses (see eas.json).',
    );
  }

  return {
    ...config,
    name,
    slug,
    plugins: [
      ...(config.plugins ?? []),
      ['react-native-maps', { androidGoogleMapsApiKey: mapsKey }],
      // react-native-maps brings in WorkManager, which starts with the app.
      // With Expo SDK 58's defaults, R8 removed the constructor of
      // WorkManager's database class: the keep rule shipped with the Room
      // version it uses (2.5.0) no longer keeps constructors under AGP 9, so
      // every launch crashed. Release builds therefore skip R8. The APK is a
      // little larger, and crash logs keep their real class names.
      ['expo-build-properties', { android: { enableMinifyInReleaseBuilds: false } }],
    ],
  };
};
