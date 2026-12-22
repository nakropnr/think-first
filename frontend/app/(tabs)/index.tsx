/**
 * Home Screen - Motivational Dashboard (Milestone 6 + Phase 4)
 * 
 * Shows:
 * - Welcome message with time-based greeting
 * - Optional scheduled protection status pill
 * - Motivational card & key stats: Blocks Today, Min Saved
 * - Focus streak (current + best) & Last 7 Days activity chart
 * - Success rate with visual progress bar
 * - Currently unlocked apps with live countdowns
 * - Protection overview & all-time totals
 */

import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState, useMemo } from 'react';
import {
  ColorPalette,
  Typography,
  Spacing,
  BorderRadius,
} from '@/src/constants';
import { useTheme } from '@/src/hooks/use-theme';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { useAppsStore } from '@/src/stores/apps.store';
import { useSettingsStore } from '@/src/stores/settings.store';
import { AppIcon } from '@/src/components/AppIcon';
import { HapticsService } from '@/src/services/haptics.service';
import {
  formatCountdown,
  formatMinutesOfDay,
  getLocalDateString,
  getRecentLocalDates,
  getShortWeekdayLabel,
  isWithinSchedule,
} from '@/src/services/time.service';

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
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { stats, getSuccessRate } = useStatisticsStore();
  const { apps, lockApp, checkAndUpdateTimers } = useAppsStore();
  const { settings } = useSettingsStore();
  const [currentTime, setCurrentTime] = useState(Date.now());

  const handleRelockNow = async (appId: string) => {
    void HapticsService.selection(settings.hapticsEnabled);
    await lockApp(appId);
  };

  const hasActiveTimers = useMemo(
    () => apps.some((a) => a.unlockUntil !== null),
    [apps]
  );

  // Tick every second only while at least one app has an active unlock timer
  useEffect(() => {
    if (!hasActiveTimers) return;

    setCurrentTime(Date.now());
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
      void checkAndUpdateTimers();
    }, 1000);
    return () => clearInterval(interval);
  }, [hasActiveTimers, checkAndUpdateTimers]);

  // Compute derived values
  const protectedApps = useMemo(() => apps.filter((a) => a.isProtected), [apps]);
  const unlockedApps = useMemo(
    () =>
      apps.filter(
        (a) => a.unlockUntil !== null && a.unlockUntil > currentTime
      ),
    [apps, currentTime]
  );
  const successRate = getSuccessRate();
  const motivation = getMotivationalMessage(stats.blocksToday, stats.timeSavedMinutes);
  const scheduleActiveNow = isWithinSchedule(settings.schedule);

  // Build rolling 7-day activity chart dataset
  const weeklyBars = useMemo(() => {
    const todayStr = getLocalDateString();
    const dates = getRecentLocalDates(7);
    const byDate = new Map(stats.dailyHistory.map((e) => [e.date, e.blocks]));
    const items = dates.map((date) => ({
      date,
      label: getShortWeekdayLabel(date),
      blocks: byDate.get(date) ?? 0,
      isToday: date === todayStr,
    }));
    const maxBlocks = Math.max(1, ...items.map((item) => item.blocks));
    return items.map((item) => ({
      ...item,
      heightPct: item.blocks > 0 ? Math.max(14, Math.round((item.blocks / maxBlocks) * 100)) : 6,
    }));
  }, [stats.dailyHistory]);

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

        {/* Optional Scheduled Protection Banner */}
        {settings.schedule.enabled && (
          <View
            style={[
              styles.scheduleBanner,
              scheduleActiveNow
                ? styles.scheduleBannerActive
                : styles.scheduleBannerPaused,
            ]}
            testID="schedule-status-banner"
          >
            <MaterialIcons
              name={scheduleActiveNow ? 'schedule' : 'bedtime'}
              size={18}
              color={scheduleActiveNow ? colors.success : colors.textSecondary}
            />
            <Text
              style={[
                styles.scheduleBannerText,
                scheduleActiveNow && styles.scheduleBannerTextActive,
              ]}
            >
              {scheduleActiveNow
                ? `Schedule active · ${formatMinutesOfDay(settings.schedule.startMinutes)} – ${formatMinutesOfDay(settings.schedule.endMinutes)}`
                : `Schedule paused · next window ${formatMinutesOfDay(settings.schedule.startMinutes)}`}
            </Text>
          </View>
        )}

        {/* Motivation Card */}
        <View style={styles.motivationCard} testID="motivation-card">
          <Text style={styles.motivationEmoji}>{motivation.emoji}</Text>
          <Text style={styles.motivationText}>{motivation.message}</Text>
        </View>

        {/* Stat Cards Row */}
        <View style={styles.statCardsRow}>
          <View style={[styles.statCard, styles.statCardPrimary]} testID="blocks-today-card">
            <MaterialIcons name="block" size={28} color={colors.primary} />
            <Text style={styles.statValue}>{stats.blocksToday}</Text>
            <Text style={styles.statLabel}>Blocks Today</Text>
          </View>

          <View style={[styles.statCard, styles.statCardSuccess]} testID="time-saved-card">
            <MaterialIcons name="schedule" size={28} color={colors.success} />
            <Text style={styles.statValue}>{stats.timeSavedMinutes}</Text>
            <Text style={styles.statLabel}>Min Saved</Text>
          </View>
        </View>

        {/* Focus Streak Card */}
        <View style={styles.streakCard} testID="streak-card">
          <View style={styles.streakItem}>
            <Text style={styles.streakEmoji}>🔥</Text>
            <View>
              <Text style={styles.streakValue}>
                {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}
              </Text>
              <Text style={styles.streakLabel}>Current Streak</Text>
            </View>
          </View>
          <View style={styles.streakDivider} />
          <View style={styles.streakItem}>
            <Text style={styles.streakEmoji}>🏆</Text>
            <View>
              <Text style={styles.streakValue}>
                {stats.bestStreak} {stats.bestStreak === 1 ? 'day' : 'days'}
              </Text>
              <Text style={styles.streakLabel}>Best Streak</Text>
            </View>
          </View>
        </View>

        {/* Last 7 Days Activity Chart */}
        <View style={styles.chartCard} testID="weekly-activity-card">
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Last 7 Days</Text>
            <Text style={styles.chartSubtitle}>Daily blocks</Text>
          </View>
          <View style={styles.chartBarsRow}>
            {weeklyBars.map((bar) => (
              <View key={bar.date} style={styles.chartBarColumn}>
                <Text style={styles.chartBarCount}>
                  {bar.blocks > 0 ? bar.blocks : ''}
                </Text>
                <View style={styles.chartBarTrack}>
                  <View
                    style={[
                      styles.chartBarFill,
                      { height: `${bar.heightPct}%` },
                      bar.blocks === 0
                        ? styles.chartBarEmpty
                        : bar.isToday
                          ? styles.chartBarToday
                          : styles.chartBarPast,
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.chartBarLabel,
                    bar.isToday && styles.chartBarLabelToday,
                  ]}
                >
                  {bar.label}
                </Text>
              </View>
            ))}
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
                <View style={styles.unlockedAppIconWrap}>
                  <AppIcon icon={app.icon} size={32} emojiSize={26} />
                </View>
                <View style={styles.unlockedAppInfo}>
                  <Text style={styles.unlockedAppName}>{app.name}</Text>
                  <Text style={styles.unlockedAppTimer}>
                    Re-locks in {formatCountdown(Math.max(0, (app.unlockUntil ?? 0) - currentTime))}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.relockButton}
                  onPress={() => handleRelockNow(app.id)}
                  testID={`home-relock-${app.id}`}
                >
                  <MaterialIcons name="lock" size={16} color={colors.warning} />
                  <Text style={styles.relockButtonText}>Lock</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Protection Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Protection Overview</Text>
          <View style={styles.overviewCard}>
            <View style={styles.overviewRow}>
              <MaterialIcons name="shield" size={22} color={colors.primary} />
              <Text style={styles.overviewLabel}>Protected Apps</Text>
              <Text style={styles.overviewValue}>
                {protectedApps.length}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.overviewRow}>
              <MaterialIcons name="apps" size={22} color={colors.textSecondary} />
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
            <MaterialIcons name="rocket-launch" size={32} color={colors.primary} />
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

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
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
      color: colors.textSecondary,
      marginBottom: 4,
    },
    headerTitle: {
      fontSize: Typography.sizes['3xl'],
      fontWeight: Typography.weights.bold,
      color: colors.text,
    },
    // Schedule banner
    scheduleBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.lg,
      marginBottom: Spacing.md,
    },
    scheduleBannerActive: {
      backgroundColor: colors.successLight,
    },
    scheduleBannerPaused: {
      backgroundColor: colors.surface,
    },
    scheduleBannerText: {
      flex: 1,
      fontSize: Typography.sizes.sm,
      fontWeight: Typography.weights.medium,
      color: colors.textSecondary,
    },
    scheduleBannerTextActive: {
      color: colors.success,
    },
    // Motivation Card
    motivationCard: {
      backgroundColor: colors.primaryDark,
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
      color: colors.onPrimary,
      fontWeight: Typography.weights.medium,
      textAlign: 'center',
    },
    // Stat cards
    statCardsRow: {
      flexDirection: 'row',
      gap: Spacing.md,
      marginBottom: Spacing.md,
    },
    statCard: {
      flex: 1,
      padding: Spacing.lg,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
    },
    statCardPrimary: {
      backgroundColor: colors.primaryLight + '25',
    },
    statCardSuccess: {
      backgroundColor: colors.successLight,
    },
    statValue: {
      fontSize: Typography.sizes['3xl'],
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginTop: Spacing.sm,
      marginBottom: Spacing.xs,
    },
    statLabel: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    // Streak card
    streakCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.lg,
    },
    streakItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: Spacing.sm,
    },
    streakEmoji: {
      fontSize: 28,
    },
    streakValue: {
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.bold,
      color: colors.text,
    },
    streakLabel: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
    },
    streakDivider: {
      width: 1,
      height: 36,
      backgroundColor: colors.border,
    },
    // Weekly activity bar chart
    chartCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
    },
    chartHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: Spacing.md,
    },
    chartTitle: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    chartSubtitle: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
    },
    chartBarsRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 112,
      gap: Spacing.xs,
    },
    chartBarColumn: {
      flex: 1,
      alignItems: 'center',
      height: '100%',
      justifyContent: 'flex-end',
    },
    chartBarCount: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      fontWeight: Typography.weights.medium,
      height: 16,
      marginBottom: 4,
    },
    chartBarTrack: {
      flex: 1,
      width: '65%',
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    chartBarFill: {
      width: '100%',
      borderRadius: BorderRadius.sm,
      minHeight: 4,
    },
    chartBarEmpty: {
      backgroundColor: colors.border,
    },
    chartBarPast: {
      backgroundColor: colors.primaryLight,
    },
    chartBarToday: {
      backgroundColor: colors.primary,
    },
    chartBarLabel: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      marginTop: Spacing.xs,
    },
    chartBarLabelToday: {
      color: colors.primary,
      fontWeight: Typography.weights.bold,
    },
    // Progress card
    progressCard: {
      backgroundColor: colors.surface,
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
      color: colors.text,
    },
    progressHint: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      marginTop: 2,
    },
    progressValue: {
      fontSize: Typography.sizes['2xl'],
      fontWeight: Typography.weights.bold,
      color: colors.primary,
    },
    progressBarBackground: {
      height: 10,
      backgroundColor: colors.surfaceDark,
      borderRadius: 5,
      overflow: 'hidden',
    },
    progressBarFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: 5,
    },
    // Sections
    section: {
      marginBottom: Spacing.lg,
    },
    sectionTitle: {
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
      marginBottom: Spacing.md,
    },
    // Unlocked apps
    unlockedAppCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.warningLight,
      padding: Spacing.md,
      borderRadius: BorderRadius.lg,
      marginBottom: Spacing.sm,
    },
    unlockedAppIconWrap: {
      width: 36,
      height: 36,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: Spacing.md,
    },
    relockButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.background,
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.xs,
      borderRadius: BorderRadius.md,
    },
    relockButtonText: {
      fontSize: Typography.sizes.xs,
      fontWeight: Typography.weights.semibold,
      color: colors.warning,
    },
    unlockedAppInfo: {
      flex: 1,
    },
    unlockedAppName: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    unlockedAppTimer: {
      fontSize: Typography.sizes.sm,
      color: colors.warning,
      marginTop: 2,
    },
    // Overview
    overviewCard: {
      backgroundColor: colors.surface,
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
      color: colors.text,
    },
    overviewValue: {
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.bold,
      color: colors.primary,
    },
    divider: {
      height: 1,
      backgroundColor: colors.divider,
    },
    // All time
    allTimeCard: {
      backgroundColor: colors.surface,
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
      color: colors.textSecondary,
    },
    allTimeValue: {
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    // Getting started
    gettingStartedCard: {
      backgroundColor: colors.primaryLight + '25',
      padding: Spacing.xl,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
    },
    gettingStartedTitle: {
      fontSize: Typography.sizes.xl,
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginTop: Spacing.md,
      marginBottom: Spacing.sm,
    },
    gettingStartedText: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 22,
    },
  });
