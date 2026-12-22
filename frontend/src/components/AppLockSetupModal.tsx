/**
 * App Lock Setup Modal (Android Usage Access + Display Over Other Apps + Battery)
 *
 * Guides the user through granting the permissions used by Think First's
 * foreground monitor service:
 * 1. Usage Access (PACKAGE_USAGE_STATS) — detects foreground app package name
 * 2. Display Over Other Apps (SYSTEM_ALERT_WINDOW) — opens math challenge over locked apps
 * 3. Unrestricted Battery (Recommended) — prevents Samsung/Xiaomi/OPPO from killing background monitoring
 *
 * Does NOT use Accessibility Service, keeping banking and finance apps unaffected.
 */

import { useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { ColorPalette, Typography, Spacing, BorderRadius } from '@/src/constants';
import { useTheme } from '@/src/hooks/use-theme';
import { AppLockPermissions } from '@/src/types';

interface AppLockSetupModalProps {
  visible: boolean;
  permissions: AppLockPermissions | null;
  onClose: () => void;
  onGrantUsageAccess: () => void;
  onGrantOverlay: () => void;
  onGrantBattery: () => void;
}

export function AppLockSetupModal({
  visible,
  permissions,
  onClose,
  onGrantUsageAccess,
  onGrantOverlay,
  onGrantBattery,
}: AppLockSetupModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const usageGranted = Boolean(permissions?.usageStatsGranted);
  const overlayGranted = Boolean(permissions?.overlayPermissionGranted);
  const batteryIgnored = Boolean(permissions?.batteryOptimizationIgnored);
  const requiredGranted = usageGranted && overlayGranted;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay} testID="app-lock-setup-modal">
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.iconContainer}>
              <MaterialIcons
                name={requiredGranted ? 'verified-user' : 'shield'}
                size={36}
                color={requiredGranted ? colors.success : colors.primary}
              />
            </View>

            <Text style={styles.title}>
              {requiredGranted ? 'Protection Ready' : 'Enable Automatic App Blocking'}
            </Text>
            <Text style={styles.subtitle}>
              {requiredGranted
                ? 'Required permissions are granted. Think First will automatically challenge you when a protected app opens.'
                : 'Grant two standard Android permissions so Think First can detect and lock distracting apps.'}
            </Text>

            <View style={styles.stepsContainer}>
              <PermissionStepCard
                stepNumber={1}
                title="Usage Access"
                badge="Required"
                description="Detects which app is currently on screen so protected apps trigger your math challenge."
                granted={usageGranted}
                grantedLabel="Granted · Manage"
                onPress={onGrantUsageAccess}
                testID="setup-grant-usage-access"
                colors={colors}
                styles={styles}
              />

              <PermissionStepCard
                stepNumber={2}
                title="Display Over Other Apps"
                badge="Required"
                description="Allows Think First to open the math challenge screen immediately over a locked app."
                granted={overlayGranted}
                grantedLabel="Granted · Manage"
                onPress={onGrantOverlay}
                testID="setup-grant-overlay"
                colors={colors}
                styles={styles}
              />

              <PermissionStepCard
                stepNumber={3}
                title="Unrestricted Battery"
                badge="Recommended"
                description="Prevents Samsung, Xiaomi, or OPPO battery savers from stopping protection in the background."
                granted={batteryIgnored}
                grantedLabel="Unrestricted · Manage"
                onPress={onGrantBattery}
                testID="setup-grant-battery"
                colors={colors}
                styles={styles}
              />
            </View>

            <View style={styles.privacyBox}>
              <MaterialIcons name="account-balance" size={18} color={colors.success} />
              <Text style={styles.privacyText}>
                Banking-app friendly: Think First does not use Accessibility Service and never reads screen text, passwords, or keystrokes. Everything stays offline on your device.
              </Text>
            </View>
          </ScrollView>

          <TouchableOpacity
            style={[styles.closeButton, requiredGranted && styles.doneButton]}
            onPress={onClose}
            testID="setup-modal-close"
          >
            <Text style={[styles.closeButtonText, requiredGranted && styles.doneButtonText]}>
              {requiredGranted ? 'Done' : 'Close'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

interface PermissionStepCardProps {
  stepNumber: number;
  title: string;
  badge: string;
  description: string;
  granted: boolean;
  grantedLabel: string;
  onPress: () => void;
  testID: string;
  colors: ColorPalette;
  styles: ReturnType<typeof createStyles>;
}

function PermissionStepCard({
  stepNumber,
  title,
  badge,
  description,
  granted,
  grantedLabel,
  onPress,
  testID,
  colors,
  styles,
}: PermissionStepCardProps) {
  return (
    <View style={[styles.stepCard, granted && styles.stepCardGranted]}>
      <View style={styles.stepHeader}>
        <View style={[styles.stepBadge, granted && styles.stepBadgeGranted]}>
          {granted ? (
            <MaterialIcons name="check" size={16} color={colors.onPrimary} />
          ) : (
            <Text style={styles.stepBadgeText}>{stepNumber}</Text>
          )}
        </View>
        <View style={styles.stepTextWrap}>
          <View style={styles.stepTitleRow}>
            <Text style={styles.stepTitle}>{title}</Text>
            <Text style={styles.stepTag}>{badge}</Text>
          </View>
          <Text style={styles.stepDescription}>{description}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.stepAction, granted && styles.stepActionGranted]}
        onPress={onPress}
        testID={testID}
      >
        <Text style={[styles.stepActionText, granted && styles.stepActionTextGranted]}>
          {granted ? grantedLabel : 'Open Settings'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: Spacing.lg,
    },
    card: {
      backgroundColor: colors.background,
      borderRadius: BorderRadius.xl,
      padding: Spacing.xl,
      width: '100%',
      maxWidth: 420,
      maxHeight: '90%',
    },
    iconContainer: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primaryLight + '30',
      justifyContent: 'center',
      alignItems: 'center',
      alignSelf: 'center',
      marginBottom: Spacing.md,
    },
    title: {
      fontSize: Typography.sizes.xl,
      fontWeight: Typography.weights.bold,
      color: colors.text,
      textAlign: 'center',
      marginBottom: Spacing.xs,
    },
    subtitle: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: Spacing.lg,
    },
    stepsContainer: {
      gap: Spacing.md,
      marginBottom: Spacing.md,
    },
    stepCard: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      gap: Spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    stepCardGranted: {
      borderColor: colors.success,
      backgroundColor: colors.successLight,
    },
    stepHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: Spacing.sm,
    },
    stepBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.primaryDark,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 2,
    },
    stepBadgeGranted: {
      backgroundColor: colors.success,
    },
    stepBadgeText: {
      fontSize: Typography.sizes.xs,
      fontWeight: Typography.weights.bold,
      color: colors.onPrimary,
    },
    stepTextWrap: {
      flex: 1,
    },
    stepTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: Spacing.xs,
      marginBottom: 2,
    },
    stepTitle: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
      flexShrink: 1,
    },
    stepTag: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      fontWeight: Typography.weights.medium,
    },
    stepDescription: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    stepAction: {
      backgroundColor: colors.primaryDark,
      paddingVertical: Spacing.sm,
      borderRadius: BorderRadius.md,
      alignItems: 'center',
    },
    stepActionGranted: {
      backgroundColor: colors.background,
    },
    stepActionText: {
      fontSize: Typography.sizes.sm,
      fontWeight: Typography.weights.semibold,
      color: colors.onPrimary,
    },
    stepActionTextGranted: {
      color: colors.success,
    },
    privacyBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: Spacing.sm,
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.md,
      padding: Spacing.md,
      marginBottom: Spacing.lg,
    },
    privacyText: {
      flex: 1,
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    closeButton: {
      backgroundColor: colors.surface,
      paddingVertical: Spacing.md,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
    },
    doneButton: {
      backgroundColor: colors.primaryDark,
    },
    closeButtonText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    doneButtonText: {
      color: colors.onPrimary,
    },
  });
