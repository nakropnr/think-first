/**
 * Lock Screen — Thin Presentation View over the Challenge Engine
 *
 * Delegates all domain state and accounting invariants (session persistence,
 * double-block suppression, unlock, cooldown entry/recovery, and resisted
 * timeSavedMinutes) to `useChallengeStore`.
 *
 * Keeps only view concerns here: text input, visual feedback & presentation
 * delays, haptics, and navigation / native handoff (`launchApp`, `goToHome`).
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ColorPalette,
  Typography,
  Spacing,
  BorderRadius,
  TIMING,
  SUCCESS_MESSAGES,
  RETRY_MESSAGES,
  COOLDOWN_MESSAGES,
} from '@/src/constants';
import { useTheme } from '@/src/hooks/use-theme';
import { useAppsStore } from '@/src/stores/apps.store';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useChallengeStore } from '@/src/stores/challenge.store';
import { useLifecycleStore } from '@/src/stores/lifecycle.store';
import { HapticsService } from '@/src/services/haptics.service';
import { formatCountdown } from '@/src/services/time.service';
import {
  isNativeModuleAvailable,
  launchApp,
  goToHome,
} from '@/src/services/app-lock.service';
import { AppIcon } from '@/src/components/AppIcon';

const RETRY_FEEDBACK_MS = 1200;

function pickMessage(messages: string[]): string {
  return messages[Math.floor(Math.random() * messages.length)];
}

export default function LockScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { appId, targetPackage } = useLocalSearchParams<{
    appId: string;
    targetPackage?: string;
  }>();
  const isNativeIntercept = Boolean(targetPackage && isNativeModuleAvailable());

  const apps = useAppsStore((state) => state.apps);
  const settings = useSettingsStore((state) => state.settings);
  const currentTime = useLifecycleStore((state) => state.now);
  const {
    status,
    problem,
    attempts,
    cooldownUntil,
    startChallenge,
    submitAnswer,
    advanceToNextProblem,
    abandonChallenge,
  } = useChallengeStore();

  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });
  const [isProcessing, setIsProcessing] = useState(false);

  const hasExited = useRef(false);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const app = useMemo(() => apps.find((a) => a.id === appId), [apps, appId]);

  const clearPendingTimeouts = () => {
    if (retryTimeoutRef.current !== null) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    if (unlockTimeoutRef.current !== null) {
      clearTimeout(unlockTimeoutRef.current);
      unlockTimeoutRef.current = null;
    }
  };

  // Start/reset challenge whenever appId changes (including Android singleTask reuse)
  useEffect(() => {
    clearPendingTimeouts();
    hasExited.current = false;
    setUserAnswer('');
    setFeedback({ type: null, message: '' });
    setIsProcessing(false);

    if (appId) {
      void startChallenge(appId);
    }

    return () => {
      clearPendingTimeouts();
      void abandonChallenge();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId]);

  // Clear stale cooldown feedback automatically when shared clock recovers into a challenge
  const inCooldown = status === 'cooldown' && cooldownUntil !== null;
  useEffect(() => {
    if (status === 'challenging') {
      setFeedback({ type: null, message: '' });
      setUserAnswer('');
      setIsProcessing(false);
    }
  }, [status]);

  // Android hardware back: route to Home in native interception mode
  useEffect(() => {
    if (Platform.OS === 'android') {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (isNativeIntercept) {
          void handleExit();
          return true;
        }
        return false;
      });
      return () => subscription.remove();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNativeIntercept]);

  const cooldownRemaining = cooldownUntil
    ? Math.max(0, cooldownUntil - currentTime)
    : 0;

  const handleSubmit = async () => {
    if (isProcessing || status !== 'challenging' || !problem) {
      return;
    }

    setIsProcessing(true);
    const outcome = await submitAnswer(userAnswer);

    if (outcome.kind === 'ignored') {
      setIsProcessing(false);
      return;
    }

    if (outcome.kind === 'unlocked') {
      void HapticsService.success(settings.hapticsEnabled);
      setFeedback({ type: 'success', message: pickMessage(SUCCESS_MESSAGES) });

      clearPendingTimeouts();
      unlockTimeoutRef.current = setTimeout(() => {
        unlockTimeoutRef.current = null;
        if (!hasExited.current) {
          hasExited.current = true;
          if (isNativeIntercept && targetPackage) {
            void launchApp(targetPackage).then((launched) => {
              if (router.canGoBack()) {
                router.back();
              } else if (launched) {
                router.replace('/(tabs)');
              }
            });
          } else {
            router.back();
          }
        }
      }, TIMING.SUCCESS_MESSAGE_DURATION);
      return;
    }

    if (outcome.kind === 'cooldown') {
      void HapticsService.warning(settings.hapticsEnabled);
      setFeedback({ type: 'error', message: pickMessage(COOLDOWN_MESSAGES) });
      setUserAnswer('');
      setIsProcessing(false);
      return;
    }

    // Retry with new math problem after brief feedback flash
    void HapticsService.error(settings.hapticsEnabled);
    setFeedback({ type: 'error', message: pickMessage(RETRY_MESSAGES) });
    clearPendingTimeouts();
    retryTimeoutRef.current = setTimeout(() => {
      retryTimeoutRef.current = null;
      advanceToNextProblem();
      setUserAnswer('');
      setFeedback({ type: null, message: '' });
      setIsProcessing(false);
    }, RETRY_FEEDBACK_MS);
  };

  const handleExit = async () => {
    if (hasExited.current) return;
    hasExited.current = true;
    clearPendingTimeouts();
    await abandonChallenge();
    if (isNativeIntercept) {
      await goToHome();
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
      return;
    }
    router.back();
  };

  if (!app) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>App not found</Text>
          <TouchableOpacity onPress={handleExit} style={styles.exitButton}>
            <Text style={styles.exitButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // COOLDOWN SCREEN
  if (inCooldown && cooldownRemaining > 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']} testID="cooldown-screen">
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={handleExit}
            style={styles.exitButtonIcon}
            testID="lock-screen-exit"
          >
            <MaterialIcons name="close" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.cooldownIconContainer}>
            <Text style={styles.cooldownEmoji}>🧘</Text>
          </View>

          <Text style={styles.cooldownTitle}>Take a Breath</Text>
          <Text style={styles.cooldownMessage}>
            {feedback.message || "Time for a break — you've got this!"}
          </Text>

          <View style={styles.cooldownTimerContainer}>
            <Text style={styles.cooldownTimerLabel}>Try again in</Text>
            <Text style={styles.cooldownTimer} testID="cooldown-timer">
              {formatCountdown(cooldownRemaining)}
            </Text>
          </View>

          <View style={styles.cooldownAppInfo}>
            <View style={styles.cooldownAppIcon}>
              <AppIcon icon={app.icon} size={32} emojiSize={28} />
            </View>
            <Text style={styles.cooldownAppName}>{app.name}</Text>
          </View>

          <Text style={styles.cooldownTip}>
            💡 Use this time to check in with yourself.{'\n'}
            Do you really need this app right now?
          </Text>

          {isNativeIntercept && (
            <TouchableOpacity
              style={styles.goHomeButton}
              onPress={handleExit}
              testID="cooldown-go-home"
            >
              <Text style={styles.goHomeButtonText}>Go to Home Screen</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // MAIN CHALLENGE SCREEN
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']} testID="lock-screen">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={handleExit}
            style={styles.exitButtonIcon}
            testID="lock-screen-exit"
          >
            <MaterialIcons name="close" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* App Info */}
          <View style={styles.appInfoContainer}>
            <View style={styles.appIcon}>
              <AppIcon icon={app.icon} size={64} emojiSize={56} />
            </View>
            <Text style={styles.appName}>{app.name}</Text>
            <Text style={styles.thinkFirstText}>Think First</Text>
          </View>

          {/* Challenge Section */}
          <View style={styles.challengeCard}>
            <Text style={styles.challengePrompt}>Solve to unlock</Text>

            {problem && (
              <>
                <Text style={styles.problemText} testID="math-problem">
                  {problem.question} = ?
                </Text>

                <TextInput
                  style={[
                    styles.answerInput,
                    feedback.type === 'success' && styles.answerInputSuccess,
                    feedback.type === 'error' && styles.answerInputError,
                  ]}
                  value={userAnswer}
                  onChangeText={setUserAnswer}
                  placeholder="Your answer"
                  placeholderTextColor={colors.textLight}
                  keyboardType="number-pad"
                  autoFocus
                  onSubmitEditing={handleSubmit}
                  editable={!isProcessing}
                  testID="answer-input"
                />

                {/* Feedback message */}
                {feedback.type && (
                  <Text
                    style={[
                      styles.feedbackText,
                      feedback.type === 'success' && styles.feedbackSuccess,
                      feedback.type === 'error' && styles.feedbackError,
                    ]}
                    testID="feedback-message"
                  >
                    {feedback.message}
                  </Text>
                )}

                <TouchableOpacity
                  style={[
                    styles.submitButton,
                    (!userAnswer.trim() || isProcessing) && styles.submitButtonDisabled,
                  ]}
                  onPress={handleSubmit}
                  disabled={!userAnswer.trim() || isProcessing}
                  testID="submit-answer-button"
                >
                  <Text style={styles.submitButtonText}>
                    {feedback.type === 'success'
                      ? 'Unlocked!'
                      : isProcessing
                        ? 'Checking...'
                        : 'Submit'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Attempt Counter */}
          {attempts > 0 && (
            <View style={styles.attemptContainer}>
              <Text style={styles.attemptText}>
                Attempt {attempts} of {settings.maxAttempts}
              </Text>
              <View style={styles.attemptDots}>
                {Array.from({ length: settings.maxAttempts }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.attemptDot,
                      i < attempts && styles.attemptDotFilled,
                    ]}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Difficulty Badge */}
          {problem && (
            <View style={styles.difficultyBadge}>
              <Text style={styles.difficultyText}>
                {problem.difficulty.toUpperCase()}
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    keyboardView: {
      flex: 1,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      paddingHorizontal: Spacing.md,
      paddingTop: Spacing.sm,
    },
    exitButtonIcon: {
      padding: Spacing.sm,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: Spacing.xl,
      paddingBottom: Spacing.xl,
      justifyContent: 'center',
    },
    errorContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: Spacing.xl,
    },
    errorText: {
      fontSize: Typography.sizes.lg,
      color: colors.textSecondary,
      marginBottom: Spacing.lg,
    },
    exitButton: {
      padding: Spacing.md,
      paddingHorizontal: Spacing.xl,
      backgroundColor: colors.primaryDark,
      borderRadius: BorderRadius.md,
    },
    exitButtonText: {
      color: colors.onPrimary,
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
    },
    appInfoContainer: {
      alignItems: 'center',
      marginBottom: Spacing.xl,
    },
    appIcon: {
      marginBottom: Spacing.sm,
      justifyContent: 'center',
      alignItems: 'center',
    },
    appName: {
      fontSize: Typography.sizes['2xl'],
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginBottom: Spacing.xs,
    },
    thinkFirstText: {
      fontSize: Typography.sizes.sm,
      color: colors.primary,
      fontWeight: Typography.weights.semibold,
      letterSpacing: 1,
    },
    challengeCard: {
      backgroundColor: colors.surface,
      padding: Spacing.xl,
      borderRadius: BorderRadius.xl,
      alignItems: 'center',
    },
    challengePrompt: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      marginBottom: Spacing.md,
    },
    problemText: {
      fontSize: Typography.sizes['4xl'],
      fontWeight: Typography.weights.bold,
      color: colors.text,
      marginBottom: Spacing.xl,
      textAlign: 'center',
    },
    answerInput: {
      width: '100%',
      backgroundColor: colors.background,
      borderWidth: 2,
      borderColor: colors.border,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      fontSize: Typography.sizes['2xl'],
      fontWeight: Typography.weights.semibold,
      color: colors.text,
      textAlign: 'center',
      marginBottom: Spacing.md,
    },
    answerInputSuccess: {
      borderColor: colors.success,
      backgroundColor: colors.successLight,
    },
    answerInputError: {
      borderColor: colors.error,
      backgroundColor: colors.errorLight,
    },
    feedbackText: {
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.medium,
      marginBottom: Spacing.md,
      textAlign: 'center',
    },
    feedbackSuccess: {
      color: colors.success,
    },
    feedbackError: {
      color: colors.error,
    },
    submitButton: {
      width: '100%',
      backgroundColor: colors.primaryDark,
      padding: Spacing.md,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
    },
    submitButtonDisabled: {
      backgroundColor: colors.textLight,
    },
    submitButtonText: {
      color: colors.onPrimary,
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.semibold,
    },
    attemptContainer: {
      alignItems: 'center',
      marginTop: Spacing.xl,
    },
    attemptText: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      marginBottom: Spacing.sm,
    },
    attemptDots: {
      flexDirection: 'row',
      gap: Spacing.sm,
    },
    attemptDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: colors.border,
    },
    attemptDotFilled: {
      backgroundColor: colors.error,
    },
    difficultyBadge: {
      marginTop: Spacing.xl,
      alignSelf: 'center',
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
      backgroundColor: colors.primaryLight + '30',
      borderRadius: BorderRadius.full,
    },
    difficultyText: {
      fontSize: Typography.sizes.xs,
      color: colors.primary,
      fontWeight: Typography.weights.bold,
      letterSpacing: 1,
    },
    cooldownIconContainer: {
      alignItems: 'center',
      marginBottom: Spacing.lg,
    },
    cooldownEmoji: {
      fontSize: 80,
    },
    cooldownTitle: {
      fontSize: Typography.sizes['3xl'],
      fontWeight: Typography.weights.bold,
      color: colors.text,
      textAlign: 'center',
      marginBottom: Spacing.sm,
    },
    cooldownMessage: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: Spacing.xl,
      paddingHorizontal: Spacing.lg,
    },
    cooldownTimerContainer: {
      backgroundColor: colors.warningLight,
      padding: Spacing.xl,
      borderRadius: BorderRadius.xl,
      alignItems: 'center',
      marginBottom: Spacing.xl,
    },
    cooldownTimerLabel: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      marginBottom: Spacing.sm,
    },
    cooldownTimer: {
      fontSize: Typography.sizes['4xl'],
      fontWeight: Typography.weights.bold,
      color: colors.warning,
    },
    cooldownAppInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: Spacing.xl,
    },
    cooldownAppIcon: {
      marginRight: Spacing.sm,
      justifyContent: 'center',
      alignItems: 'center',
    },
    cooldownAppName: {
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.semibold,
      color: colors.text,
    },
    cooldownTip: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      textAlign: 'center',
      fontStyle: 'italic',
      lineHeight: 22,
      paddingHorizontal: Spacing.md,
    },
    goHomeButton: {
      marginTop: Spacing.xl,
      backgroundColor: colors.primaryDark,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.xl,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
      alignSelf: 'center',
    },
    goHomeButtonText: {
      color: colors.onPrimary,
      fontSize: Typography.sizes.base,
      fontWeight: Typography.weights.semibold,
    },
  });
