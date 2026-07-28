/**
 * Settings Screen - Full Configuration (Milestone 7)
 * 
 * Users can configure:
 * - Math difficulty (Easy/Medium/Hard)
 * - Unlock duration (5/10/15/30 minutes)
 * - Max attempts before cooldown (2/3/5)
 * - Cooldown duration (3/5/10 minutes)
 * - Reset all statistics
 * - Clear all data
 */

import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius } from '@/src/constants';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { useAppsStore } from '@/src/stores/apps.store';
import { StorageService } from '@/src/services/storage.service';
import { Difficulty } from '@/src/types';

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

export default function SettingsScreen() {
  const {
    settings,
    loadSettings,
    updateDifficulty,
    updateUnlockDuration,
    updateMaxAttempts,
    updateCooldownDuration,
  } = useSettingsStore();
  const { resetAllStats } = useStatisticsStore();
  const { loadApps } = useAppsStore();

  const [modalType, setModalType] = useState<
    'difficulty' | 'unlock' | 'attempts' | 'cooldown' | null
  >(null);
  const [confirmModal, setConfirmModal] = useState<'stats' | 'all' | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  /**
   * Handle option selection based on modal type
   */
  const handleSelect = async (value: any) => {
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
    }
    setModalType(null);
  };

  /**
   * Handle reset actions
   */
  const handleResetStats = async () => {
    await resetAllStats();
    setConfirmModal(null);
  };

  const handleClearAll = async () => {
    await StorageService.clearAllData();
    await loadSettings();
    await loadApps();
    await resetAllStats();
    setConfirmModal(null);
  };

  const getModalOptions = (): OptionItem<any>[] => {
    switch (modalType) {
      case 'difficulty': return DIFFICULTY_OPTIONS;
      case 'unlock': return UNLOCK_DURATION_OPTIONS;
      case 'attempts': return MAX_ATTEMPTS_OPTIONS;
      case 'cooldown': return COOLDOWN_OPTIONS;
      default: return [];
    }
  };

  const getModalTitle = (): string => {
    switch (modalType) {
      case 'difficulty': return 'Math Difficulty';
      case 'unlock': return 'Unlock Duration';
      case 'attempts': return 'Max Attempts';
      case 'cooldown': return 'Cooldown Duration';
      default: return '';
    }
  };

  const getCurrentValue = (): any => {
    switch (modalType) {
      case 'difficulty': return settings.difficulty;
      case 'unlock': return settings.unlockDuration;
      case 'attempts': return settings.maxAttempts;
      case 'cooldown': return settings.cooldownDuration;
      default: return null;
    }
  };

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
            testID="setting-difficulty"
          />
          <SettingRow
            icon="error-outline"
            label="Max Attempts"
            value={`${settings.maxAttempts} tries`}
            onPress={() => setModalType('attempts')}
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
            testID="setting-unlock"
          />
          <SettingRow
            icon="hourglass-empty"
            label="Cooldown Duration"
            value={`${settings.cooldownDuration} min`}
            onPress={() => setModalType('cooldown')}
            testID="setting-cooldown"
          />
        </View>

        {/* Data Section */}
        <Text style={styles.sectionTitle}>Data</Text>
        <View style={styles.section}>
          <SettingRow
            icon="refresh"
            label="Reset Statistics"
            value=""
            onPress={() => setConfirmModal('stats')}
            danger
            testID="reset-stats"
          />
          <SettingRow
            icon="delete-forever"
            label="Clear All Data"
            value=""
            onPress={() => setConfirmModal('all')}
            danger
            testID="clear-all-data"
          />
        </View>

        {/* About Section */}
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.section}>
          <View style={styles.aboutCard}>
            <Text style={styles.aboutTitle}>Think First</Text>
            <Text style={styles.aboutVersion}>Version 1.0.0 · MVP</Text>
            <Text style={styles.aboutDescription}>
              Reduce mindless social media usage by introducing intentional friction.
              Ask yourself: &quot;Do I really need to open this app?&quot;
            </Text>
          </View>
        </View>

        {/* Note about native features */}
        <View style={styles.noteCard}>
          <MaterialIcons name="info-outline" size={20} color={Colors.primary} />
          <Text style={styles.noteText}>
            App detection features require a native Android build. In this preview,
            use the play button on any app to test the lock screen.
          </Text>
        </View>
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
              <MaterialIcons name="close" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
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
                  <MaterialIcons name="check-circle" size={24} color={Colors.primary} />
                )}
              </TouchableOpacity>
            );
          })}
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
              <MaterialIcons name="warning" size={40} color={Colors.warning} />
            </View>
            <Text style={styles.confirmTitle}>
              {confirmModal === 'stats' ? 'Reset Statistics?' : 'Clear All Data?'}
            </Text>
            <Text style={styles.confirmMessage}>
              {confirmModal === 'stats'
                ? 'This will reset your blocks, unlocks, and time saved counters to zero. This cannot be undone.'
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
    </SafeAreaView>
  );
}

/**
 * Setting Row Component
 */
interface SettingRowProps {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  value: string;
  onPress: () => void;
  danger?: boolean;
  testID?: string;
}

function SettingRow({ icon, label, value, onPress, danger, testID }: SettingRowProps) {
  return (
    <TouchableOpacity
      style={styles.settingRow}
      onPress={onPress}
      testID={testID}
    >
      <MaterialIcons
        name={icon}
        size={22}
        color={danger ? Colors.error : Colors.primary}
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
        color={Colors.textLight}
      />
    </TouchableOpacity>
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
    paddingBottom: Spacing.lg,
  },
  headerTitle: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  section: {
    backgroundColor: Colors.surface,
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
    borderBottomColor: Colors.divider,
    gap: Spacing.md,
  },
  settingLabel: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.text,
    fontWeight: Typography.weights.medium,
  },
  settingLabelDanger: {
    color: Colors.error,
  },
  settingValue: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    marginRight: Spacing.xs,
  },
  aboutCard: {
    padding: Spacing.lg,
  },
  aboutTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  aboutVersion: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  aboutDescription: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  noteCard: {
    flexDirection: 'row',
    backgroundColor: Colors.primaryLight + '15',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginTop: Spacing.md,
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  noteText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  // Option Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
  },
  modalContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing['2xl'],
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
    color: Colors.text,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.xs,
    backgroundColor: Colors.surface,
  },
  optionRowSelected: {
    backgroundColor: Colors.primaryLight + '20',
  },
  optionInfo: {
    flex: 1,
  },
  optionLabel: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  optionLabelSelected: {
    color: Colors.primary,
  },
  optionDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  // Confirmation Modal
  confirmOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  confirmCard: {
    backgroundColor: Colors.background,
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
    backgroundColor: Colors.warningLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  confirmTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  confirmMessage: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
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
    backgroundColor: Colors.surface,
  },
  confirmButtonCancelText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  confirmButtonDanger: {
    backgroundColor: Colors.error,
  },
  confirmButtonDangerText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.background,
  },
});
