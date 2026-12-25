/**
 * Settings Screen - Full Configuration (Milestone 7 + Phase 4)
 * 
 * Users can configure:
 * - Math difficulty (Easy/Medium/Hard) & Max attempts (2/3/5)
 * - Unlock duration (5/10/15/30 min) & Cooldown duration (3/5/10/15 min)
 * - Scheduled protection window (daytime or overnight)
 * - Appearance (Light / Dark / System) & Haptic feedback
 * - Android Usage Access & Overlay permissions (native builds)
 * - Reset statistics & Clear all data
 */

import { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Switch,
  AppState,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  ColorPalette,
  Typography,
  Spacing,
  BorderRadius,
  PRIVACY_POLICY_URL,
} from '@/src/constants';
import { useTheme } from '@/src/hooks/use-theme';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { useAppsStore } from '@/src/stores/apps.store';
import { StorageService } from '@/src/services/storage.service';
import { HapticsService } from '@/src/services/haptics.service';
import { formatMinutesOfDay } from '@/src/services/time.service';
import {
  checkPermissions,
  openBatteryOptimizationSettings,
  openOverlaySettings,
  openUsageAccessSettings,
  requestNotificationPermission,
  startMonitoring,
} from '@/src/services/app-lock.service';
import { AppLockSetupModal } from '@/src/components/AppLockSetupModal';
import { AppLockPermissions, Difficulty, ThemeMode } from '@/src/types';

interface OptionItem<T> {
  value: T;
  label: string;
  description?: string;
}

const DIFFICULTY_OPTIONS: OptionItem<Difficulty>[] = [
  { value: 'easy', label: 'Easy', description: 'Addition & subtraction (7+5)' },
  { value: 'medium', label: 'Medium', description: 'Multiplication & division (8×6)' },
  { value: 'hard', label: 'Hard', description: 'Mixed operations (15×4-12)' },
];

const UNLOCK_DURATION_OPTIONS: OptionItem<number>[] = [
  { value: 5, label: '5 minutes' },
  { value: 10, label: '10 minutes', description: 'Recommended' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
];

const MAX_ATTEMPTS_OPTIONS: OptionItem<number>[] = [
  { value: 2, label: '2 attempts', description: 'Strict' },
  { value: 3, label: '3 attempts', description: 'Recommended' },
  { value: 5, label: '5 attempts', description: 'Lenient' },
];

const COOLDOWN_OPTIONS: OptionItem<number>[] = [
  { value: 3, label: '3 minutes' },
  { value: 5, label: '5 minutes', description: 'Recommended' },
  { value: 10, label: '10 minutes' },
  { value: 15, label: '15 minutes' },
];

const THEME_OPTIONS: OptionItem<ThemeMode>[] = [
  { value: 'light', label: 'Light', description: 'Bright motivational palette' },
  { value: 'dark', label: 'Dark', description: 'Calm midnight slate palette' },
  { value: 'system', label: 'System', description: 'Follow device setting' },
];

const SCHEDULE_TIME_OPTIONS: OptionItem<number>[] = Array.from(
  { length: 48 },
  (_, index) => {
    const minutes = index * 30;
    return {
      value: minutes,
      label: formatMinutesOfDay(minutes),
    };
  }
);

type PickerModalType =
  | 'difficulty'
  | 'unlock'
  | 'attempts'
  | 'cooldown'
  | 'theme'
  | 'scheduleStart'
  | 'scheduleEnd'
  | null;

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const {
    settings,
    loadSettings,
    updateDifficulty,
    updateUnlockDuration,
    updateMaxAttempts,
    updateCooldownDuration,
    updateHapticsEnabled,
    updateTheme,
    updateSchedule,
  } = useSettingsStore();
  const { resetAllStats, loadStats } = useStatisticsStore();
  const { apps, loadApps } = useAppsStore();
  const protectedCount = useMemo(
    () => apps.filter((a) => a.isProtected).length,
    [apps]
  );

  const [modalType, setModalType] = useState<PickerModalType>(null);
  const [confirmModal, setConfirmModal] = useState<'stats' | 'all' | null>(null);
  const [permissions, setPermissions] = useState<AppLockPermissions | null>(null);
  const [showSetupModal, setShowSetupModal] = useState(false);

  useEffect(() => {
    let active = true;
    const refreshPermissions = async () => {
      const perms = await checkPermissions();
      if (active) setPermissions(perms);
    };
    void refreshPermissions();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshPermissions();
      }
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const handleOpenUsageAccessSettings = async () => {
    await openUsageAccessSettings();
  };

  const handleOpenOverlaySettings = async () => {
    await openOverlaySettings();
  };

  const handleOpenBatterySettings = async () => {
    await openBatteryOptimizationSettings();
  };

  const handleMonitorStatusPress = async () => {
    void HapticsService.selection(settings.hapticsEnabled);
    if (!permissions?.canDetectApps) {
      void requestNotificationPermission();
      setShowSetupModal(true);
      return;
    }
    await requestNotificationPermission();
    await startMonitoring();
    const updated = await checkPermissions();
    setPermissions(updated);
  };

  const handleSelect = async (value: any) => {
    void HapticsService.selection(settings.hapticsEnabled);
    switch (modalType) {
      case 'difficulty':
        await updateDifficulty(value);
        break;
      case 'unlock':
        await updateUnlockDuration(value);
        break;
      case 'attempts':
        await updateMaxAttempts(value);
        break;
      case 'cooldown':
        await updateCooldownDuration(value);
        break;
      case 'theme':
        await updateTheme(value);
        break;
      case 'scheduleStart':
        await updateSchedule({ startMinutes: value });
        break;
      case 'scheduleEnd':
        await updateSchedule({ endMinutes: value });
        break;
    }
    setModalType(null);
  };

  const handleToggleHaptics = async (enabled: boolean) => {
    await updateHapticsEnabled(enabled);
    if (enabled) {
      void HapticsService.selection(true);
    }
  };

  const handleToggleSchedule = async (enabled: boolean) => {
    void HapticsService.selection(settings.hapticsEnabled);
    await updateSchedule({ enabled });
  };

  const handleResetStats = async () => {
    await resetAllStats();
    setConfirmModal(null);
  };

  const handleClearAll = async () => {
    await StorageService.clearAllData();
    await Promise.all([loadSettings(), loadApps(), loadStats()]);
    setConfirmModal(null);
    router.replace('/onboarding');
  };

  const getModalOptions = (): OptionItem<any>[] => {
    switch (modalType) {
      case 'difficulty': return DIFFICULTY_OPTIONS;
      case 'unlock': return UNLOCK_DURATION_OPTIONS;
      case 'attempts': return MAX_ATTEMPTS_OPTIONS;
      case 'cooldown': return COOLDOWN_OPTIONS;
      case 'theme': return THEME_OPTIONS;
      case 'scheduleStart': return SCHEDULE_TIME_OPTIONS;
      case 'scheduleEnd': return SCHEDULE_TIME_OPTIONS;
      default: return [];
    }
  };

  const getModalTitle = (): string => {
    switch (modalType) {
      case 'difficulty': return 'Math Difficulty';
      case 'unlock': return 'Unlock Duration';
      case 'attempts': return 'Max Attempts';
      case 'cooldown': return 'Cooldown Duration';
      case 'theme': return 'Appearance';
      case 'scheduleStart': return 'Schedule Start Time';
      case 'scheduleEnd': return 'Schedule End Time';
      default: return '';
    }
  };

  const getCurrentValue = (): any => {
    switch (modalType) {
      case 'difficulty': return settings.difficulty;
      case 'unlock': return settings.unlockDuration;
      case 'attempts': return settings.maxAttempts;
      case 'cooldown': return settings.cooldownDuration;
      case 'theme': return settings.theme;
      case 'scheduleStart': return settings.schedule.startMinutes;
      case 'scheduleEnd': return settings.schedule.endMinutes;
      default: return null;
    }
  };

  const formatThemeLabel = (theme: ThemeMode): string =>
    theme.charAt(0).toUpperCase() + theme.slice(1);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
          <Text style={styles.headerSubtitle}>Configure your protection</Text>
        </View>

        {/* Challenge Section */}
        <Text style={styles.sectionTitle}>Challenge</Text>
        <View style={styles.section}>
          <SettingRow
            icon="speed"
            label="Difficulty"
            value={settings.difficulty.charAt(0).toUpperCase() + settings.difficulty.slice(1)}
            onPress={() => setModalType('difficulty')}
            colors={colors}
            styles={styles}
            testID="setting-difficulty"
          />
          <SettingRow
            icon="error-outline"
            label="Max Attempts"
            value={`${settings.maxAttempts} tries`}
            onPress={() => setModalType('attempts')}
            colors={colors}
            styles={styles}
            testID="setting-attempts"
          />
        </View>

        {/* Timers Section */}
        <Text style={styles.sectionTitle}>Timers</Text>
        <View style={styles.section}>
          <SettingRow
            icon="timer"
            label="Unlock Duration"
            value={`${settings.unlockDuration} min`}
            onPress={() => setModalType('unlock')}
            colors={colors}
            styles={styles}
            testID="setting-unlock"
          />
          <SettingRow
            icon="hourglass-empty"
            label="Cooldown Duration"
            value={`${settings.cooldownDuration} min`}
            onPress={() => setModalType('cooldown')}
            colors={colors}
            styles={styles}
            testID="setting-cooldown"
          />
        </View>

        {/* Protection Schedule Section */}
        <Text style={styles.sectionTitle}>Protection Schedule</Text>
        <View style={styles.section}>
          <View style={styles.settingRow}>
            <MaterialIcons name="schedule" size={22} color={colors.primary} />
            <View style={styles.toggleTextWrap}>
              <Text style={styles.settingLabel}>Scheduled Window</Text>
              <Text style={styles.settingSublabel}>
                {settings.schedule.enabled
                  ? 'Block only during chosen hours'
                  : 'Always active 24/7'}
              </Text>
            </View>
            <Switch
              value={settings.schedule.enabled}
              onValueChange={handleToggleSchedule}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={settings.schedule.enabled ? colors.primary : colors.textLight}
              testID="setting-schedule-toggle"
            />
          </View>

          {settings.schedule.enabled && (
            <>
              <SettingRow
                icon="wb-sunny"
                label="Start Time"
                value={formatMinutesOfDay(settings.schedule.startMinutes)}
                onPress={() => setModalType('scheduleStart')}
                colors={colors}
                styles={styles}
                testID="setting-schedule-start"
              />
              <SettingRow
                icon="nights-stay"
                label="End Time"
                value={formatMinutesOfDay(settings.schedule.endMinutes)}
                onPress={() => setModalType('scheduleEnd')}
                colors={colors}
                styles={styles}
                testID="setting-schedule-end"
              />
            </>
          )}
        </View>

        {/* Experience Section (Theme & Haptics) */}
        <Text style={styles.sectionTitle}>Experience</Text>
        <View style={styles.section}>
          <SettingRow
            icon="palette"
            label="Appearance"
            value={formatThemeLabel(settings.theme)}
            onPress={() => setModalType('theme')}
            colors={colors}
            styles={styles}
            testID="setting-theme"
          />
          <View style={styles.settingRow}>
            <MaterialIcons name="vibration" size={22} color={colors.primary} />
            <View style={styles.toggleTextWrap}>
              <Text style={styles.settingLabel}>Haptic Feedback</Text>
              <Text style={styles.settingSublabel}>
                Tactile cues on answers and toggles
              </Text>
            </View>
            <Switch
              value={settings.hapticsEnabled}
              onValueChange={handleToggleHaptics}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={settings.hapticsEnabled ? colors.primary : colors.textLight}
              testID="setting-haptics"
            />
          </View>
        </View>

        {/* Native Android App Interception Section */}
        {permissions?.isNativeSupported && (
          <>
            <Text style={styles.sectionTitle}>App Interception</Text>
            <View style={styles.section}>
              <SettingRow
                icon="verified-user"
                label="Protection Service"
                value={
                  !permissions.canDetectApps
                    ? 'Setup Required'
                    : protectedCount === 0
                      ? 'Add an App'
                      : permissions.isMonitoringActive
                        ? 'Active'
                        : 'Paused · Tap to Restart'
                }
                onPress={handleMonitorStatusPress}
                colors={colors}
                styles={styles}
                testID="setting-monitor-status"
              />
              <SettingRow
                icon="bar-chart"
                label="Usage Access"
                value={permissions.usageStatsGranted ? 'Granted' : 'Not Granted'}
                onPress={() => {
                  void requestNotificationPermission();
                  setShowSetupModal(true);
                }}
                colors={colors}
                styles={styles}
                testID="setting-usage-access"
              />
              <SettingRow
                icon="layers"
                label="Display Over Other Apps"
                value={permissions.overlayPermissionGranted ? 'Granted' : 'Not Granted'}
                onPress={() => {
                  void requestNotificationPermission();
                  setShowSetupModal(true);
                }}
                colors={colors}
                styles={styles}
                testID="setting-overlay-permission"
              />
              <SettingRow
                icon="battery-charging-full"
                label="Battery Optimization"
                value={permissions.batteryOptimizationIgnored ? 'Unrestricted' : 'Optimized'}
                onPress={() => setShowSetupModal(true)}
                colors={colors}
                styles={styles}
                testID="setting-battery-optimization"
              />
            </View>
          </>
        )}

        {/* Data Section */}
        <Text style={styles.sectionTitle}>Data</Text>
        <View style={styles.section}>
          <SettingRow
            icon="refresh"
            label="Reset Statistics"
            value=""
            onPress={() => setConfirmModal('stats')}
            danger
            colors={colors}
            styles={styles}
            testID="reset-stats"
          />
          <SettingRow
            icon="delete-forever"
            label="Clear All Data"
            value=""
            onPress={() => setConfirmModal('all')}
            danger
            colors={colors}
            styles={styles}
            testID="clear-all-data"
          />
        </View>

        {/* About Section */}
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.section}>
          <View style={styles.aboutCard}>
            <Text style={styles.aboutTitle}>Think First</Text>
            <Text style={styles.aboutVersion}>Version 1.0.0</Text>
            <Text style={styles.aboutDescription}>
              Reduce mindless social media usage by introducing intentional friction.
              Ask yourself: &quot;Do I really need to open this app?&quot;
            </Text>
          </View>
          <SettingRow
            icon="privacy-tip"
            label="Privacy Policy"
            value="100% Offline"
            onPress={() => {
              void Linking.openURL(PRIVACY_POLICY_URL).catch(() => {});
            }}
            colors={colors}
            styles={styles}
            testID="setting-privacy-policy"
          />
        </View>

        {/* Note about native features (shown on Web / Expo Go) */}
        {!permissions?.isNativeSupported && (
          <View style={styles.noteCard}>
            <MaterialIcons name="info-outline" size={20} color={colors.primary} />
            <Text style={styles.noteText}>
              Automatic app interception requires a native Android dev build (`npx expo run:android`).
              In Web or Expo Go preview, use the play button on any app to test the lock screen.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Option Selection Modal */}
      <Modal
        visible={modalType !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setModalType(null)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setModalType(null)}
        />
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{getModalTitle()}</Text>
            <TouchableOpacity onPress={() => setModalType(null)}>
              <MaterialIcons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            {getModalOptions().map((option) => {
              const isSelected = getCurrentValue() === option.value;
              return (
                <TouchableOpacity
                  key={String(option.value)}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  onPress={() => handleSelect(option.value)}
                  testID={`option-${option.value}`}
                >
                  <View style={styles.optionInfo}>
                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                      {option.label}
                    </Text>
                    {option.description && (
                      <Text style={styles.optionDescription}>{option.description}</Text>
                    )}
                  </View>
                  {isSelected && (
                    <MaterialIcons name="check-circle" size={24} color={colors.primary} />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </Modal>

      {/* Confirmation Modal */}
      <Modal
        visible={confirmModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmModal(null)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <MaterialIcons name="warning" size={40} color={colors.warning} />
            </View>
            <Text style={styles.confirmTitle}>
              {confirmModal === 'stats' ? 'Reset Statistics?' : 'Clear All Data?'}
            </Text>
            <Text style={styles.confirmMessage}>
              {confirmModal === 'stats'
                ? 'This will reset your blocks, streaks, and time saved counters to zero. This cannot be undone.'
                : 'This will delete ALL your data including protected apps, settings, and statistics. This cannot be undone.'}
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity
                style={[styles.confirmButton, styles.confirmButtonCancel]}
                onPress={() => setConfirmModal(null)}
                testID="confirm-cancel"
              >
                <Text style={styles.confirmButtonCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, styles.confirmButtonDanger]}
                onPress={confirmModal === 'stats' ? handleResetStats : handleClearAll}
                testID="confirm-proceed"
              >
                <Text style={styles.confirmButtonDangerText}>
                  {confirmModal === 'stats' ? 'Reset' : 'Clear All'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <AppLockSetupModal
        visible={showSetupModal}
        permissions={permissions}
        onClose={() => setShowSetupModal(false)}
        onGrantUsageAccess={handleOpenUsageAccessSettings}
        onGrantOverlay={handleOpenOverlaySettings}
        onGrantBattery={handleOpenBatterySettings}
      />
    </SafeAreaView>
  );
}

interface SettingRowProps {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  value: string;
  onPress: () => void;
  danger?: boolean;
  colors: ColorPalette;
  styles: ReturnType<typeof createStyles>;
  testID?: string;
}

function SettingRow({
  icon,
  label,
  value,
  onPress,
  danger,
  colors,
  styles,
  testID,
}: SettingRowProps) {
  return (
    <TouchableOpacity
      style={styles.settingRow}
      onPress={onPress}
      testID={testID}
    >
      <MaterialIcons
        name={icon}
        size={22}
        color={danger ? colors.error : colors.primary}
      />
      <Text style={[styles.settingLabel, danger && styles.settingLabelDanger]}>
        {label}
      </Text>
      {value ? (
        <Text style={styles.settingValue}>{value}</Text>
      ) : null}
      <MaterialIcons
        name="chevron-right"
        size={20}
        color={colors.textLight}
      />
    </TouchableOpacity>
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
      paddingBottom: Spacing.lg,
    },
    headerTitle: {
      fontSize: Typography.sizes['3xl'],
      fontWeight: Typography.weights.bold,
      color: colors.text,
    },
    headerSubtitle: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      marginTop: 2,
    },
    sectionTitle: {
      fontSize: Typography.sizes.sm,
      fontWeight: Typography.weights.semibold,
      color: colors.textSecondary,
      marginBottom: Spacing.sm,
      marginTop: Spacing.md,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    section: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      overflow: 'hidden',
      marginBottom: Spacing.sm,
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
      gap: Spacing.md,
    },
    toggleTextWrap: {
      flex: 1,
    },
    settingLabel: {
      flex: 1,
      fontSize: Typography.sizes.base,
      color: colors.text,
      fontWeight: Typography.weights.medium,
    },
    settingSublabel: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      marginTop: 2,
    },
    settingLabelDanger: {
      color: colors.error,
    },
    settingValue: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      marginRight: Spacing.xs,
    },
    aboutCard: {
      padding: Spacing.lg,
    },
    aboutTitle: {
      fontSize: Typography.sizes.xl,
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginBottom: Spacing.xs,
    },
    aboutVersion: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      marginBottom: Spacing.md,
    },
    aboutDescription: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    noteCard: {
      flexDirection: 'row',
      backgroundColor: colors.primaryLight + '20',
      padding: Spacing.md,
      borderRadius: BorderRadius.lg,
      marginTop: Spacing.md,
      gap: Spacing.sm,
      alignItems: 'flex-start',
    },
    noteText: {
      flex: 1,
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    // Option Modal
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
    },
    modalContainer: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: colors.background,
      borderTopLeftRadius: BorderRadius.xl,
      borderTopRightRadius: BorderRadius.xl,
      padding: Spacing.lg,
      paddingBottom: Spacing['2xl'],
      maxHeight: '70%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.md,
    },
    modalTitle: {
      fontSize: Typography.sizes.xl,
      fontWeight: Typography.weights.bold,
      color: colors.text,
    },
    modalScroll: {
      maxHeight: 360,
    },
    optionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.md,
      marginBottom: Spacing.xs,
      backgroundColor: colors.surface,
    },
    optionRowSelected: {
      backgroundColor: colors.primaryLight + '25',
    },
    optionInfo: {
      flex: 1,
    },
    optionLabel: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    optionLabelSelected: {
      color: colors.primary,
    },
    optionDescription: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      marginTop: 2,
    },
    // Confirmation Modal
    confirmOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: Spacing.xl,
    },
    confirmCard: {
      backgroundColor: colors.background,
      borderRadius: BorderRadius.xl,
      padding: Spacing.xl,
      width: '100%',
      maxWidth: 360,
      alignItems: 'center',
    },
    confirmIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.warningLight,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: Spacing.md,
    },
    confirmTitle: {
      fontSize: Typography.sizes.xl,
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginBottom: Spacing.sm,
      textAlign: 'center',
    },
    confirmMessage: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: Spacing.xl,
      lineHeight: 22,
    },
    confirmButtons: {
      flexDirection: 'row',
      gap: Spacing.md,
      width: '100%',
    },
    confirmButton: {
      flex: 1,
      paddingVertical: Spacing.md,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
    },
    confirmButtonCancel: {
      backgroundColor: colors.surface,
    },
    confirmButtonCancelText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    confirmButtonDanger: {
      backgroundColor: colors.error,
    },
    confirmButtonDangerText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.onPrimary,
    },
  });
