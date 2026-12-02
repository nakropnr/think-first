/**
 * Root Index - Entry Point
 * 
 * Checks if user has completed onboarding.
 * - First launch → Onboarding
 * - Returning user → Main app (tabs)
 */

import { Redirect } from 'expo-router';
import { useSettingsStore } from '@/src/stores/settings.store';

export default function Index() {
  const isFirstLaunch = useSettingsStore((state) => state.settings.isFirstLaunch);

  // Redirect based on hydrated first-launch status
  return isFirstLaunch ? (
    <Redirect href="/onboarding" />
  ) : (
    <Redirect href="/(tabs)" />
  );
}
