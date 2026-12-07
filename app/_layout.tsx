import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LocationProvider } from '@/features/location';
import { useDraftAutoFlush, useStoresHydrated } from '@/store';
import { useAppFonts, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const theme = useTheme();
  useDraftAutoFlush();

  // The app opens straight on the map, so location starts with it: the
  // permission prompt appears over the map on the first launch.
  return (
    <LocationProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.bg },
        }}
      />
    </LocationProvider>
  );
}

export default function RootLayout() {
  const { loaded, error } = useAppFonts();
  const hydrated = useStoresHydrated();
  const ready = (loaded || error !== null) && hydrated;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  // Holding the splash until stores rehydrate avoids a flash of an empty area
  // list or the default map type on launch.
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <RootNavigator />
    </SafeAreaProvider>
  );
}
