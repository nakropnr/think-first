import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { LogBox } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { useSettingsStore } from "@/src/stores/settings.store";
import { useAppsStore } from "@/src/stores/apps.store";
import { useStatisticsStore } from "@/src/stores/statistics.store";


// Disable logbox errors etc so that users can see the app
// and agent works as expected.
LogBox.ignoreAllLogs(true)

// Keep the native splash visible from cold start until icon fonts register.
// Required because @expo/vector-icons' componentDidMount fallback fires
// Font.loadAsync against a broken vendor path if any <Icon> mounts before
// the family is registered — which throws on Android Expo Go.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useIconFonts();
  const [storesHydrated, setStoresHydrated] = useState(false);

  useEffect(() => {
    const hydrateStores = async () => {
      try {
        await Promise.all([
          useSettingsStore.getState().loadSettings(),
          useAppsStore.getState().loadApps(),
          useStatisticsStore.getState().loadStats(),
        ]);
        await useStatisticsStore.getState().checkAndResetDaily();
      } finally {
        setStoresHydrated(true);
      }
    };
    hydrateStores();
  }, []);

  const isReady = (loaded || !!error) && storesHydrated;

  useEffect(() => {
    if (isReady) {
      SplashScreen.hideAsync();
    }
  }, [isReady]);

  // If the CDN is unreachable we fall through on error rather than wedging
  // the app — icons will tofu, but the app still boots.
  if (!isReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen
            name="lock-screen"
            options={{
              // Present as modal so it feels like an overlay
              presentation: 'fullScreenModal',
              gestureEnabled: false, // Can't swipe to dismiss
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
