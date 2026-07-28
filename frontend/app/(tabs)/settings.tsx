/**
 * Settings Screen
 * 
 * This screen will allow users to configure:
 * - Math difficulty
 * - Unlock duration
 * - Max attempts
 * - Cooldown duration
 * 
 * For now, it's a placeholder. We'll build this in Milestone 7.
 */

import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Colors, Typography, Spacing, BorderRadius } from '@/src/constants';
import { useSettingsStore } from '@/src/stores/settings.store';

export default function SettingsScreen() {
  const { settings, loadSettings } = useSettingsStore();

  // Load settings on mount
  useEffect(() => {
    loadSettings();
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
          <Text style={styles.headerSubtitle}>Configure your protection</Text>
        </View>

        {/* Current Settings Display */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Current Settings</Text>
          
          <View style={styles.settingCard}>
            <MaterialIcons name="speed" size={24} color={Colors.primary} />
            <View style={styles.settingTextContainer}>
              <Text style={styles.settingLabel}>Difficulty</Text>
              <Text style={styles.settingValue}>
                {settings.difficulty.charAt(0).toUpperCase() + settings.difficulty.slice(1)}
              </Text>
            </View>
          </View>

          <View style={styles.settingCard}>
            <MaterialIcons name="timer" size={24} color={Colors.primary} />
            <View style={styles.settingTextContainer}>
              <Text style={styles.settingLabel}>Unlock Duration</Text>
              <Text style={styles.settingValue}>{settings.unlockDuration} minutes</Text>
            </View>
          </View>

          <View style={styles.settingCard}>
            <MaterialIcons name="error-outline" size={24} color={Colors.primary} />
            <View style={styles.settingTextContainer}>
              <Text style={styles.settingLabel}>Max Attempts</Text>
              <Text style={styles.settingValue}>{settings.maxAttempts}</Text>
            </View>
          </View>

          <View style={styles.settingCard}>
            <MaterialIcons name="hourglass-empty" size={24} color={Colors.primary} />
            <View style={styles.settingTextContainer}>
              <Text style={styles.settingLabel}>Cooldown Duration</Text>
              <Text style={styles.settingValue}>{settings.cooldownDuration} minutes</Text>
            </View>
          </View>
        </View>

        {/* Placeholder for future settings */}
        <View style={styles.placeholderCard}>
          <Text style={styles.placeholderText}>
            ⚙️ Full settings editor coming in Milestone 7!
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: Spacing.md,
  },
  header: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  headerTitle: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  headerSubtitle: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
  },
  settingTextContainer: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  settingLabel: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  settingValue: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  placeholderCard: {
    backgroundColor: Colors.primaryLight + '20',
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  placeholderText: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
