import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { useTheme } from "@/src/hooks/use-theme";
import { useSettingsStore } from "@/src/stores/settings.store";
import { useAppsStore } from "@/src/stores/apps.store";
import { useStatisticsStore } from "@/src/stores/statistics.store";

// Keep the native splash visible from cold start until icon fonts register.
// Required because @expo/vector-icons' componentDidMount fallback fires
// Font.loadAsync against a broken vendor path if any <Icon> mounts before
// the family is registered — which throws on Android Expo Go.
SplashScreen.preventAutoHideAsync();

async function runDailyAndTimerMaintenance() {
  const [didRollOver] = await Promise.all([
    useStatisticsStore.getState().checkAndResetDaily(),
    useAppsStore.getState().checkAndUpdateTimers(),
  ]);
  if (didRollOver) {
    await useAppsStore.getState().resetDailyBlockCounts();
  }
}

export default function RootLayout() {
  const [loaded, error] = useIconFonts();
  const { isDark } = useTheme();
  const [storesHydrated, setStoresHydrated] = useState(false);

  useEffect(() => {
    const hydrateStores = async () => {
      try {
        await Promise.all([
          useSettingsStore.getState().loadSettings(),
          useAppsStore.getState().loadApps(),
          useStatisticsStore.getState().loadStats(),
        ]);
        await runDailyAndTimerMaintenance();
      } finally {
        setStoresHydrated(true);
      }
    };
    void hydrateStores();
  }, []);

  // Re-check local midnight rollover and expired unlock timers whenever app returns to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void runDailyAndTimerMaintenance();
      }
    });
    return () => subscription.remove();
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
        <StatusBar style={isDark ? "light" : "dark"} />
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
