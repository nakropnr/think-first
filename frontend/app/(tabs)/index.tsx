/**
 * Home Screen - Motivational Dashboard
 * 
 * This is the main screen users see when they open the app.
 * It shows encouraging statistics about their progress.
 */

import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Colors, Typography, Spacing, BorderRadius } from '@/src/constants';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { useAppsStore } from '@/src/stores/apps.store';

export default function HomeScreen() {
  const { stats, checkAndResetDaily, loadStats } = useStatisticsStore();
  const { apps, loadApps } = useAppsStore();

  // Load data and check if we need to reset daily stats
  useEffect(() => {
    const loadData = async () => {
      await loadStats();
      await loadApps();
      await checkAndResetDaily();
    };
    loadData();
  }, []);

  // Count how many apps are currently protected
  const protectedCount = apps.filter((app) => app.isProtected).length;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Think First</Text>
          <Text style={styles.headerSubtitle}>
            You're building better habits! 💪
          </Text>
        </View>

        {/* Stats Cards */}
        <View style={styles.cardsContainer}>
          {/* Blocks Today */}
          <View style={[styles.card, styles.cardPrimary]}>
            <View style={styles.cardIcon}>
              <MaterialIcons name="block" size={32} color={Colors.primary} />
            </View>
            <Text style={styles.cardValue}>{stats.blocksToday}</Text>
            <Text style={styles.cardLabel}>Blocks Today</Text>
          </View>

          {/* Time Saved */}
          <View style={[styles.card, styles.cardSuccess]}>
            <View style={styles.cardIcon}>
              <MaterialIcons name="schedule" size={32} color={Colors.success} />
            </View>
            <Text style={styles.cardValue}>{stats.timeSavedMinutes}</Text>
            <Text style={styles.cardLabel}>Minutes Saved</Text>
          </View>
        </View>

        {/* Protected Apps Count */}
        <View style={styles.infoCard}>
          <MaterialIcons name="shield" size={24} color={Colors.primary} />
          <View style={styles.infoTextContainer}>
            <Text style={styles.infoTitle}>Protected Apps</Text>
            <Text style={styles.infoSubtitle}>
              {protectedCount} {protectedCount === 1 ? 'app' : 'apps'} currently protected
            </Text>
          </View>
        </View>

        {/* Total Stats */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>All Time Stats</Text>
          
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Total Blocks</Text>
            <Text style={styles.statValue}>{stats.totalBlocks}</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Successful Unlocks</Text>
            <Text style={styles.statValue}>{stats.successfulUnlocks}</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Failed Attempts</Text>
            <Text style={styles.statValue}>{stats.failedAttempts}</Text>
          </View>
        </View>

        {/* Motivational Message */}
        <View style={styles.motivationCard}>
          <Text style={styles.motivationEmoji}>🎯</Text>
          <Text style={styles.motivationText}>
            {stats.blocksToday === 0
              ? "Ready to take control of your time?"
              : stats.blocksToday < 5
              ? "Great start! Keep going!"
              : stats.blocksToday < 10
              ? "You're doing amazing! 🌟"
              : "Incredible focus today! 🚀"}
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
  cardsContainer: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  card: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
  },
  cardPrimary: {
    backgroundColor: Colors.primaryLight + '20',
  },
  cardSuccess: {
    backgroundColor: Colors.successLight + '40',
  },
  cardIcon: {
    marginBottom: Spacing.sm,
  },
  cardValue: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  cardLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
  },
  infoTextContainer: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  infoTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  infoSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  statsSection: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  statLabel: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
  },
  statValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  motivationCard: {
    backgroundColor: Colors.primaryLight + '20',
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  motivationEmoji: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  motivationText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.medium,
    color: Colors.text,
    textAlign: 'center',
  },
});
