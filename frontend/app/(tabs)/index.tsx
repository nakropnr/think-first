/**
 * Home Screen - Enhanced Motivational Dashboard (Milestone 6)
 * 
 * Shows:
 * - Welcome message with time-based greeting
 * - Key stats: Blocks Today, Time Saved
 * - Success rate with visual progress bar
 * - Active protected apps
 * - Currently unlocked apps with countdown
 * - Motivational message based on progress
 */

import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState, useMemo } from 'react';
import { Colors, Typography, Spacing, BorderRadius } from '@/src/constants';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { useAppsStore } from '@/src/stores/apps.store';
import { formatCountdown, getMillisRemaining, isActive } from '@/src/services/time.service';

/**
 * Get greeting based on time of day
 */
function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning! ☀️';
  if (hour < 17) return 'Good afternoon! 🌤️';
  if (hour < 21) return 'Good evening! 🌆';
  return 'Working late? 🌙';
}

/**
 * Get motivational message based on stats
 */
function getMotivationalMessage(blocksToday: number, timeSaved: number): {
  emoji: string;
  message: string;
} {
  if (blocksToday === 0) {
    return {
      emoji: '🎯',
      message: 'Ready to take control of your time?',
    };
  }
  if (blocksToday < 3) {
    return {
      emoji: '🌱',
      message: 'Great start! Every block is a win.',
    };
  }
  if (blocksToday < 7) {
    return {
      emoji: '💪',
      message: `You're building focus! ${timeSaved} minutes reclaimed.`,
    };
  }
  if (blocksToday < 15) {
    return {
      emoji: '🌟',
      message: 'You\'re doing amazing! Keep the momentum going.',
    };
  }
  return {
    emoji: '🚀',
    message: 'Incredible focus today! You\'re unstoppable.',
  };
}

export default function HomeScreen() {
  const { stats, checkAndResetDaily, loadStats, getSuccessRate } = useStatisticsStore();
  const { apps, loadApps, checkAndUpdateTimers } = useAppsStore();
  const [, setCurrentTime] = useState(Date.now());

  // Load data on mount
  useEffect(() => {
    const loadData = async () => {
      await loadStats();
      await loadApps();
      await checkAndResetDaily();
    };
    loadData();
  }, [loadStats, loadApps, checkAndResetDaily]);

  // Update timers every second
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
      checkAndUpdateTimers();
    }, 1000);
    return () => clearInterval(interval);
  }, [checkAndUpdateTimers]);

  // Compute derived values
  const protectedApps = useMemo(() => apps.filter((a) => a.isProtected), [apps]);
  const unlockedApps = useMemo(
    () => apps.filter((a) => isActive(a.unlockUntil)),
    [apps]
  );
  const successRate = getSuccessRate();
  const motivation = getMotivationalMessage(stats.blocksToday, stats.timeSavedMinutes);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Greeting */}
        <View style={styles.header}>
          <Text style={styles.greeting}>{getGreeting()}</Text>
          <Text style={styles.headerTitle}>Think First</Text>
        </View>

        {/* Motivation Card */}
        <View style={styles.motivationCard} testID="motivation-card">
          <Text style={styles.motivationEmoji}>{motivation.emoji}</Text>
          <Text style={styles.motivationText}>{motivation.message}</Text>
        </View>

        {/* Stat Cards Row */}
        <View style={styles.statCardsRow}>
          <View style={[styles.statCard, styles.statCardPrimary]} testID="blocks-today-card">
            <MaterialIcons name="block" size={28} color={Colors.primary} />
            <Text style={styles.statValue}>{stats.blocksToday}</Text>
            <Text style={styles.statLabel}>Blocks Today</Text>
          </View>

          <View style={[styles.statCard, styles.statCardSuccess]} testID="time-saved-card">
            <MaterialIcons name="schedule" size={28} color={Colors.success} />
            <Text style={styles.statValue}>{stats.timeSavedMinutes}</Text>
            <Text style={styles.statLabel}>Min Saved</Text>
          </View>
        </View>

        {/* Success Rate Card with Progress Bar */}
        {(stats.successfulUnlocks + stats.failedAttempts) > 0 && (
          <View style={styles.progressCard} testID="success-rate-card">
            <View style={styles.progressHeader}>
              <View>
                <Text style={styles.progressLabel}>Success Rate</Text>
                <Text style={styles.progressHint}>
                  {stats.successfulUnlocks} of {stats.successfulUnlocks + stats.failedAttempts} attempts
                </Text>
              </View>
              <Text style={styles.progressValue}>{successRate}%</Text>
            </View>
            <View style={styles.progressBarBackground}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${successRate}%` },
                ]}
              />
            </View>
          </View>
        )}

        {/* Currently Unlocked Apps */}
        {unlockedApps.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🔓 Currently Unlocked</Text>
            {unlockedApps.map((app) => (
              <View key={app.id} style={styles.unlockedAppCard}>
                <Text style={styles.unlockedAppIcon}>{app.icon || '📱'}</Text>
                <View style={styles.unlockedAppInfo}>
                  <Text style={styles.unlockedAppName}>{app.name}</Text>
                  <Text style={styles.unlockedAppTimer}>
                    Re-locks in {formatCountdown(getMillisRemaining(app.unlockUntil))}
                  </Text>
                </View>
                <MaterialIcons name="lock-open" size={20} color={Colors.warning} />
              </View>
            ))}
          </View>
        )}

        {/* Protection Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Protection Overview</Text>
          <View style={styles.overviewCard}>
            <View style={styles.overviewRow}>
              <MaterialIcons name="shield" size={22} color={Colors.primary} />
              <Text style={styles.overviewLabel}>Protected Apps</Text>
              <Text style={styles.overviewValue}>
                {protectedApps.length}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.overviewRow}>
              <MaterialIcons name="apps" size={22} color={Colors.textSecondary} />
              <Text style={styles.overviewLabel}>Total Apps</Text>
              <Text style={styles.overviewValue}>{apps.length}</Text>
            </View>
          </View>
        </View>

        {/* All Time Stats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>All Time</Text>
          <View style={styles.allTimeCard}>
            <View style={styles.allTimeRow}>
              <Text style={styles.allTimeLabel}>Total Blocks</Text>
              <Text style={styles.allTimeValue}>{stats.totalBlocks}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.allTimeRow}>
              <Text style={styles.allTimeLabel}>Successful Unlocks</Text>
              <Text style={styles.allTimeValue}>{stats.successfulUnlocks}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.allTimeRow}>
              <Text style={styles.allTimeLabel}>Failed Attempts</Text>
              <Text style={styles.allTimeValue}>{stats.failedAttempts}</Text>
            </View>
          </View>
        </View>

        {/* Getting Started Card - shown when no apps protected */}
        {apps.length === 0 && (
          <View style={styles.gettingStartedCard}>
            <MaterialIcons name="rocket-launch" size={32} color={Colors.primary} />
            <Text style={styles.gettingStartedTitle}>Get Started</Text>
            <Text style={styles.gettingStartedText}>
              Head to the Apps tab and add your first app to start building better habits!
            </Text>
          </View>
        )}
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
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  header: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  greeting: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  // Motivation Card
  motivationCard: {
    backgroundColor: Colors.primary,
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  motivationEmoji: {
    fontSize: 40,
    marginBottom: Spacing.sm,
  },
  motivationText: {
    fontSize: Typography.sizes.base,
    color: Colors.background,
    fontWeight: Typography.weights.medium,
    textAlign: 'center',
  },
  // Stat cards
  statCardsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
  },
  statCardPrimary: {
    backgroundColor: Colors.primaryLight + '20',
  },
  statCardSuccess: {
    backgroundColor: Colors.successLight + '40',
  },
  statValue: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  statLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  // Progress card
  progressCard: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  progressLabel: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  progressHint: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  progressValue: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  progressBarBackground: {
    height: 10,
    backgroundColor: Colors.surfaceDark,
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 5,
  },
  // Sections
  section: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  // Unlocked apps
  unlockedAppCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warningLight,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
  },
  unlockedAppIcon: {
    fontSize: 28,
    marginRight: Spacing.md,
  },
  unlockedAppInfo: {
    flex: 1,
  },
  unlockedAppName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  unlockedAppTimer: {
    fontSize: Typography.sizes.sm,
    color: Colors.warning,
    marginTop: 2,
  },
  // Overview
  overviewCard: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
  },
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    gap: Spacing.md,
  },
  overviewLabel: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.text,
  },
  overviewValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
  },
  // All time
  allTimeCard: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
  },
  allTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  allTimeLabel: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
  },
  allTimeValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  // Getting started
  gettingStartedCard: {
    backgroundColor: Colors.primaryLight + '20',
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
  },
  gettingStartedTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  gettingStartedText: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
});
