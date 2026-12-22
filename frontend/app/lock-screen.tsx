/**
 * Lock Screen - Math Challenge (Milestone 3 & 4)
 * 
 * This is the main challenge screen that appears when user tries to
 * open a protected app. It shows:
 * 
 * 1. Math problem based on user's difficulty setting
 * 2. Input field for answer
 * 3. Motivational messages
 * 4. Cooldown screen if user exceeded max attempts
 * 5. Success screen with countdown before unlocking
 * 
 * Flow:
 * - Correct answer → unlock app for X minutes → return to previous screen
 * - Wrong answer → new problem, increment attempts
 * - Max attempts → cooldown screen with countdown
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
  SUCCESS_MESSAGES,
  RETRY_MESSAGES,
  COOLDOWN_MESSAGES,
} from '@/src/constants';
import { useTheme } from '@/src/hooks/use-theme';
import { useAppsStore } from '@/src/stores/apps.store';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { generateMathProblem, validateAnswer } from '@/src/services/math.service';
import { HapticsService } from '@/src/services/haptics.service';
import {
  getSession,
  recordFailedAttempt,
  resetSession,
} from '@/src/services/challenge.service';
import {
  formatCountdown,
  getMillisRemaining,
  isActive,
} from '@/src/services/time.service';
import {
  isNativeModuleAvailable,
  launchApp,
  goToHome,
} from '@/src/services/app-lock.service';
import { AppIcon } from '@/src/components/AppIcon';
import { MathProblem, ChallengeSession } from '@/src/types';

/**
 * Pick a random message from an array
 */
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
  const { apps, unlockApp, incrementBlockCount } = useAppsStore();
  const { settings } = useSettingsStore();
  const {
    incrementBlocks,
    incrementSuccessfulUnlocks,
    incrementFailedAttempts,
    addTimeSaved,
  } = useStatisticsStore();

  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });
  const [session, setSession] = useState<ChallengeSession | null>(null);
  const [, setCurrentTime] = useState(Date.now());
  const [isProcessing, setIsProcessing] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const didRecordBlock = useRef(false);
  const didUnlock = useRef(false);
  const didAwardTimeSaved = useRef(false);
  const hasExited = useRef(false);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Find the app being challenged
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

  /**
   * Award estimated time saved (3 min) once per block when the user
   * resists opening the app (walks away or gets stopped by cooldown).
   */
  const awardTimeSavedIfResisted = async () => {
    if (
      didRecordBlock.current &&
      !didUnlock.current &&
      !didAwardTimeSaved.current
    ) {
      didAwardTimeSaved.current = true;
      await addTimeSaved(3);
    }
  };

  /**
   * Initialize: reset per-app challenge state, load session, record block if newly
   * intercepted, and generate problem.
   *
   * Keyed on appId so routing a new app into an already-mounted LockScreen
   * (e.g. via Android singleTask deep links) cleanly resets refs and timers.
   */
  useEffect(() => {
    let cancelled = false;

    clearPendingTimeouts();
    didRecordBlock.current = false;
    didUnlock.current = false;
    didAwardTimeSaved.current = false;
    hasExited.current = false;
    setIsInitialized(false);
    setProblem(null);
    setUserAnswer('');
    setFeedback({ type: null, message: '' });
    setSession(null);
    setIsProcessing(false);

    const init = async () => {
      const targetApp = useAppsStore.getState().apps.find((a) => a.id === appId);
      if (!targetApp) {
        if (!cancelled) {
          setIsInitialized(true);
        }
        return;
      }

      // Load session state (auto-clears expired cooldowns)
      const existingSession = await getSession(targetApp.id);
      if (cancelled) return;
      setSession(existingSession);

      const alreadyInCooldown =
        !!existingSession?.cooldownUntil &&
        existingSession.cooldownUntil > Date.now();
      const alreadyUnlocked = isActive(targetApp.unlockUntil);

      // Only count a new block when the app wasn't already unlocked or mid-cooldown
      if (!alreadyInCooldown && !alreadyUnlocked) {
        didRecordBlock.current = true;
        await incrementBlockCount(targetApp.id);
        await incrementBlocks();
        if (cancelled) return;
      }

      if (!alreadyInCooldown) {
        setProblem(
          generateMathProblem(useSettingsStore.getState().settings.difficulty)
        );
      }
      setIsInitialized(true);
    };

    void init();

    return () => {
      cancelled = true;
      clearPendingTimeouts();
      // If screen unmounts or switches apps without unlocking, credit time saved
      void awardTimeSavedIfResisted();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId]);

  /**
   * Tick every second only while a cooldown timer is active
   */
  const hasCooldownTarget = !!session?.cooldownUntil;
  useEffect(() => {
    if (!hasCooldownTarget) return;

    setCurrentTime(Date.now());
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [hasCooldownTarget]);

  /**
   * Handle Android hardware back press:
   * - In native interception mode, route to Android Home so the user cannot
   *   bypass the lock screen back into the blocked app.
   * - In preview mode, allow normal back navigation to Think First tabs.
   */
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

  /**
   * Check if user is currently in cooldown
   */
  const cooldownRemaining = session?.cooldownUntil
    ? getMillisRemaining(session.cooldownUntil)
    : 0;
  const inCooldown = cooldownRemaining > 0;

  /**
   * Recover automatically when a cooldown expires while the user stays on-screen:
   * clear the expired session and generate a fresh math challenge.
   */
  useEffect(() => {
    if (
      !isInitialized ||
      !app ||
      inCooldown ||
      problem !== null ||
      didUnlock.current
    ) {
      return;
    }

    let cancelled = false;
    const recoverFromCooldown = async () => {
      const freshSession = await getSession(app.id);
      if (cancelled) return;
      setSession(freshSession);
      setFeedback({ type: null, message: '' });
      setUserAnswer('');
      setIsProcessing(false);
      setProblem(
        generateMathProblem(useSettingsStore.getState().settings.difficulty)
      );
    };

    void recoverFromCooldown();
    return () => {
      cancelled = true;
    };
  }, [isInitialized, app, inCooldown, problem]);

  /**
   * Handle user submitting an answer
   */
  const handleSubmit = async () => {
    if (!problem || !app || isProcessing || didUnlock.current || inCooldown) {
      return;
    }

    setIsProcessing(true);

    const isCorrect = validateAnswer(userAnswer, problem.answer);

    if (isCorrect) {
      // CORRECT ANSWER — user chose to proceed into the app
      didUnlock.current = true;
      void HapticsService.success(settings.hapticsEnabled);
      setFeedback({ type: 'success', message: pickMessage(SUCCESS_MESSAGES) });

      // Update stats
      await incrementSuccessfulUnlocks();

      // Unlock the app
      await unlockApp(app.id, settings.unlockDuration);

      // Reset session
      await resetSession(app.id);

      // Keep isProcessing=true through celebration so user cannot double-submit.
      // After celebration, hand off to target app (native mode) or return to tabs.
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
      }, 1500);
      return;
    }

    // WRONG ANSWER
    const updatedSession = await recordFailedAttempt(
      app.id,
      settings.maxAttempts,
      settings.cooldownDuration
    );
    setSession(updatedSession);
    await incrementFailedAttempts();

    // Check if entered cooldown
    if (
      updatedSession.cooldownUntil &&
      updatedSession.cooldownUntil > Date.now()
    ) {
      // Enter cooldown mode — block succeeded in deterring immediate access
      void HapticsService.warning(settings.hapticsEnabled);
      await awardTimeSavedIfResisted();
      setFeedback({
        type: 'error',
        message: pickMessage(COOLDOWN_MESSAGES),
      });
      setProblem(null);
      setUserAnswer('');
      setIsProcessing(false);
    } else {
      // Show retry message and keep input locked until the next problem loads
      void HapticsService.error(settings.hapticsEnabled);
      setFeedback({ type: 'error', message: pickMessage(RETRY_MESSAGES) });
      clearPendingTimeouts();
      retryTimeoutRef.current = setTimeout(() => {
        retryTimeoutRef.current = null;
        setProblem(
          generateMathProblem(useSettingsStore.getState().settings.difficulty)
        );
        setUserAnswer('');
        setFeedback({ type: null, message: '' });
        setIsProcessing(false);
      }, 1200);
    }
  };

  /**
   * Exit lock screen without unlocking — user chose not to open the app.
   * In native interception mode, send the user to Android Home instead of
   * returning into the blocked app.
   */
  const handleExit = async () => {
    if (hasExited.current) return;
    hasExited.current = true;
    clearPendingTimeouts();
    await awardTimeSavedIfResisted();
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
  if (inCooldown) {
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
            {feedback.message || 'Time for a break — you\'ve got this!'}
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
          {session && session.attempts > 0 && (
            <View style={styles.attemptContainer}>
              <Text style={styles.attemptText}>
                Attempt {session.attempts} of {settings.maxAttempts}
              </Text>
              <View style={styles.attemptDots}>
                {Array.from({ length: settings.maxAttempts }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.attemptDot,
                      i < session.attempts && styles.attemptDotFilled,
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
    // App info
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
    // Challenge card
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
    // Attempts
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
    // Difficulty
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
    // Cooldown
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
