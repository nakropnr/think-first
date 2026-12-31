import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { useTheme } from "@/src/hooks/use-theme";
import {
  bindSharedClock,
  useLifecycleStore,
} from "@/src/stores/lifecycle.store";

// Keep the native splash visible from cold start until icon fonts register.
// Required because @expo/vector-icons' componentDidMount fallback fires
// Font.loadAsync against a broken vendor path if any <Icon> mounts before
// the family is registered — which throws on Android Expo Go.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useIconFonts();
  const { isDark } = useTheme();
  const isHydrated = useLifecycleStore((state) => state.isHydrated);

  // Cold-start hydration + initial maintenance
  useEffect(() => {
    void useLifecycleStore.getState().hydrateAll();
  }, []);

  // Single shared 1-second countdown clock for unlock timers & cooldowns
  useEffect(() => bindSharedClock(), []);

  // Re-run midnight rollover, timer checks, and native protection refresh on foreground return
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void useLifecycleStore.getState().runMaintenance();
      }
    });
    return () => subscription.remove();
  }, []);

  const isReady = (loaded || !!error) && isHydrated;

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
