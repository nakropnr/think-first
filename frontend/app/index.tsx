/**
 * Root Index - Entry Point
 * 
 * Checks if user has completed onboarding.
 * - First launch → Onboarding
 * - Returning user → Main app (tabs)
 */

import { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Redirect } from 'expo-router';
import { StorageService } from '@/src/services/storage.service';
import { Colors } from '@/src/constants';

export default function Index() {
  const [isFirstLaunch, setIsFirstLaunch] = useState<boolean | null>(null);

  useEffect(() => {
    const checkFirstLaunch = async () => {
      const firstLaunch = await StorageService.isFirstLaunch();
      setIsFirstLaunch(firstLaunch);
    };
    checkFirstLaunch();
  }, []);

  // Loading state while checking
  if (isFirstLaunch === null) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  // Redirect based on first launch status
  return isFirstLaunch ? (
    <Redirect href="/onboarding" />
  ) : (
    <Redirect href="/(tabs)" />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
});
