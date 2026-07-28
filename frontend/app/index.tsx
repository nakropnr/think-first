/**
 * Root Index - Redirect to tabs
 * 
 * Since we're using tab navigation, we redirect from root to the tabs group.
 * This file could be used for onboarding later.
 */

import { Redirect } from 'expo-router';

export default function Index() {
  // For now, just redirect to the main app (tabs)
  // In Milestone 7, we'll check if it's first launch and show onboarding
  return <Redirect href="/(tabs)" />;
}
