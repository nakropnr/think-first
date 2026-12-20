/**
 * Prominent Disclosure Modal for Android Accessibility Service (Milestone 5)
 *
 * Google Play requires an in-app prominent disclosure explaining what data
 * the Accessibility Service accesses and why, BEFORE sending the user to
 * Android's Accessibility Settings screen.
 */

import { useMemo } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { ColorPalette, Typography, Spacing, BorderRadius } from '@/src/constants';
import { useTheme } from '@/src/hooks/use-theme';

interface AccessibilityDisclosureModalProps {
  visible: boolean;
  onCancel: () => void;
  onContinue: () => void;
}

export function AccessibilityDisclosureModal({
  visible,
  onCancel,
  onContinue,
}: AccessibilityDisclosureModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay} testID="accessibility-disclosure-modal">
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.iconContainer}>
              <MaterialIcons name="shield" size={36} color={colors.primary} />
            </View>

            <Text style={styles.title}>Enable Automatic App Blocking</Text>
            <Text style={styles.subtitle}>
              Think First uses Android&apos;s Accessibility Service to detect when you open a protected app.
            </Text>

            <View style={styles.infoBlock}>
              <DisclosureBullet
                icon="visibility"
                title="What is read"
                body="Only the package name of the foreground app when windows switch (TYPE_WINDOW_STATE_CHANGED)."
                colors={colors}
                styles={styles}
              />
              <DisclosureBullet
                icon="calculate"
                title="Why it is needed"
                body="To immediately show your Think First math challenge when you launch an app you chose to protect."
                colors={colors}
                styles={styles}
              />
              <DisclosureBullet
                icon="lock"
                title="Your privacy"
                body="No screen text, passwords, keystrokes, or personal data are ever read, collected, or transmitted. Everything stays offline on your device."
                colors={colors}
                styles={styles}
              />
            </View>

            <Text style={styles.hint}>
              On the next screen, find &quot;Think First App Blocker&quot; under Downloaded Apps and turn it on.
            </Text>
          </ScrollView>

          <View style={styles.buttons}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={onCancel}
              testID="disclosure-cancel"
            >
              <Text style={styles.cancelText}>Not Now</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.continueButton]}
              onPress={onContinue}
              testID="disclosure-continue"
            >
              <Text style={styles.continueText}>Open Settings</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function DisclosureBullet({
  icon,
  title,
  body,
  colors,
  styles,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  body: string;
  colors: ColorPalette;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.bulletRow}>
      <MaterialIcons name={icon} size={20} color={colors.primary} style={styles.bulletIcon} />
      <View style={styles.bulletContent}>
        <Text style={styles.bulletTitle}>{title}</Text>
        <Text style={styles.bulletBody}>{body}</Text>
      </View>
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
      maxWidth: 400,
      maxHeight: '85%',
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
    infoBlock: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      gap: Spacing.md,
      marginBottom: Spacing.md,
    },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: Spacing.sm,
    },
    bulletIcon: {
      marginTop: 2,
    },
    bulletContent: {
      flex: 1,
    },
    bulletTitle: {
      fontSize: Typography.sizes.sm,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
      marginBottom: 2,
    },
    bulletBody: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    hint: {
      fontSize: Typography.sizes.xs,
      color: colors.textSecondary,
      textAlign: 'center',
      fontStyle: 'italic',
      marginBottom: Spacing.lg,
      lineHeight: 18,
    },
    buttons: {
      flexDirection: 'row',
      gap: Spacing.md,
    },
    button: {
      flex: 1,
      paddingVertical: Spacing.md,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
    },
    cancelButton: {
      backgroundColor: colors.surface,
    },
    cancelText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    continueButton: {
      backgroundColor: colors.primaryDark,
    },
    continueText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
      color: colors.onPrimary,
    },
  });
