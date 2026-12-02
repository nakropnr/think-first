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
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  SUCCESS_MESSAGES,
  RETRY_MESSAGES,
  COOLDOWN_MESSAGES,
} from '@/src/constants';
import { useAppsStore } from '@/src/stores/apps.store';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { generateMathProblem, validateAnswer } from '@/src/services/math.service';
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
import { MathProblem, ChallengeSession } from '@/src/types';

/**
 * Pick a random message from an array
 */
function pickMessage(messages: string[]): string {
  return messages[Math.floor(Math.random() * messages.length)];
}

export default function LockScreen() {
  const router = useRouter();
  const { appId } = useLocalSearchParams<{ appId: string }>();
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
  const hasInitialized = useRef(false);
  const didRecordBlock = useRef(false);
  const didUnlock = useRef(false);
  const didAwardTimeSaved = useRef(false);

  // Find the app being challenged
  const app = useMemo(() => apps.find((a) => a.id === appId), [apps, appId]);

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
   * Initialize: load session, record block if newly intercepted, generate problem
   * 
   * Note: We use appId (string) as the dependency instead of app (object)
   * because the app object reference changes when the store updates
   * (e.g., after unlock), which would incorrectly re-trigger this effect.
   */
  useEffect(() => {
    const init = async () => {
      if (!app || hasInitialized.current) return;
      hasInitialized.current = true;

      // Load session state (auto-clears expired cooldowns)
      const existingSession = await getSession(app.id);
      setSession(existingSession);

      const alreadyInCooldown =
        !!existingSession?.cooldownUntil &&
        existingSession.cooldownUntil > Date.now();
      const alreadyUnlocked = isActive(app.unlockUntil);

      // Only count a new block when the app wasn't already unlocked or mid-cooldown
      if (!alreadyInCooldown && !alreadyUnlocked) {
        didRecordBlock.current = true;
        await incrementBlockCount(app.id);
        await incrementBlocks();
      }

      if (!alreadyInCooldown) {
        setProblem(generateMathProblem(settings.difficulty));
      }
    };
    init();

    return () => {
      // If screen unmounts (e.g. hardware back) without unlocking, credit time saved
      void awardTimeSavedIfResisted();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId]);

  /**
   * Update timer every second (for cooldown countdown)
   */
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  /**
   * Prevent Android back button from closing the lock screen
   * (Important - user shouldn't be able to bypass the lock)
   */
  useEffect(() => {
    if (Platform.OS === 'android') {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        // Allow going back to Think First app tabs (since this is demo mode)
        return false;
      });
      return () => subscription.remove();
    }
  }, []);

  /**
   * Check if user is currently in cooldown
   */
  const cooldownRemaining = session?.cooldownUntil
    ? getMillisRemaining(session.cooldownUntil)
    : 0;
  const inCooldown = cooldownRemaining > 0;

  /**
   * Handle user submitting an answer
   */
  const handleSubmit = async () => {
    if (!problem || !app || isProcessing) return;

    setIsProcessing(true);

    const isCorrect = validateAnswer(userAnswer, problem.answer);

    if (isCorrect) {
      // CORRECT ANSWER — user chose to proceed into the app
      didUnlock.current = true;
      setFeedback({ type: 'success', message: pickMessage(SUCCESS_MESSAGES) });

      // Update stats
      await incrementSuccessfulUnlocks();

      // Unlock the app
      await unlockApp(app.id, settings.unlockDuration);

      // Reset session
      await resetSession(app.id);

      // Return to previous screen after brief celebration
      setTimeout(() => {
        router.back();
      }, 1500);
    } else {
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
        await awardTimeSavedIfResisted();
        setFeedback({
          type: 'error',
          message: pickMessage(COOLDOWN_MESSAGES),
        });
        setProblem(null);
      } else {
        // Show retry message and new problem
        setFeedback({ type: 'error', message: pickMessage(RETRY_MESSAGES) });
        setTimeout(() => {
          setProblem(generateMathProblem(settings.difficulty));
          setUserAnswer('');
          setFeedback({ type: null, message: '' });
        }, 1200);
      }
    }

    setUserAnswer('');
    setIsProcessing(false);
  };

  /**
   * Exit lock screen without unlocking — user chose not to open the app
   */
  const handleExit = async () => {
    await awardTimeSavedIfResisted();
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
      <SafeAreaView style={styles.container} testID="cooldown-screen">
        <View style={styles.content}>
          {/* Exit button (top-right for testing) */}
          <TouchableOpacity
            onPress={handleExit}
            style={styles.exitTop}
            testID="lock-screen-exit"
          >
            <MaterialIcons name="close" size={24} color={Colors.textSecondary} />
          </TouchableOpacity>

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
            <Text style={styles.cooldownAppIcon}>{app.icon || '📱'}</Text>
            <Text style={styles.cooldownAppName}>{app.name}</Text>
          </View>

          <Text style={styles.cooldownTip}>
            💡 Use this time to check in with yourself.{'\n'}
            Do you really need this app right now?
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // MAIN CHALLENGE SCREEN
  return (
    <SafeAreaView style={styles.container} testID="lock-screen">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          {/* Exit button (for testing) */}
          <TouchableOpacity
            onPress={handleExit}
            style={styles.exitTop}
            testID="lock-screen-exit"
          >
            <MaterialIcons name="close" size={24} color={Colors.textSecondary} />
          </TouchableOpacity>

          {/* App Info */}
          <View style={styles.appInfoContainer}>
            <Text style={styles.appIcon}>{app.icon || '📱'}</Text>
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
                  placeholderTextColor={Colors.textLight}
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
                    {isProcessing ? 'Checking...' : 'Submit'}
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
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: Spacing.xl,
    justifyContent: 'center',
  },
  exitTop: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    padding: Spacing.sm,
    zIndex: 10,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorText: {
    fontSize: Typography.sizes.lg,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  exitButton: {
    padding: Spacing.md,
    paddingHorizontal: Spacing.xl,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
  },
  exitButtonText: {
    color: Colors.background,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  // App info
  appInfoContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  appIcon: {
    fontSize: 64,
    marginBottom: Spacing.sm,
  },
  appName: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  thinkFirstText: {
    fontSize: Typography.sizes.sm,
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
    letterSpacing: 1,
  },
  // Challenge card
  challengeCard: {
    backgroundColor: Colors.surface,
    padding: Spacing.xl,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
  },
  challengePrompt: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  problemText: {
    fontSize: Typography.sizes['4xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.xl,
    textAlign: 'center',
  },
  answerInput: {
    width: '100%',
    backgroundColor: Colors.background,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  answerInputSuccess: {
    borderColor: Colors.success,
    backgroundColor: Colors.successLight,
  },
  answerInputError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorLight,
  },
  feedbackText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  feedbackSuccess: {
    color: Colors.success,
  },
  feedbackError: {
    color: Colors.error,
  },
  submitButton: {
    width: '100%',
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: Colors.textLight,
  },
  submitButtonText: {
    color: Colors.background,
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
    color: Colors.textSecondary,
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
    backgroundColor: Colors.border,
  },
  attemptDotFilled: {
    backgroundColor: Colors.error,
  },
  // Difficulty
  difficultyBadge: {
    position: 'absolute',
    bottom: Spacing.xl,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.primaryLight + '30',
    borderRadius: BorderRadius.full,
  },
  difficultyText: {
    fontSize: Typography.sizes.xs,
    color: Colors.primary,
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
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  cooldownMessage: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  cooldownTimerContainer: {
    backgroundColor: Colors.warningLight,
    padding: Spacing.xl,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  cooldownTimerLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  cooldownTimer: {
    fontSize: Typography.sizes['4xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.warning,
  },
  cooldownAppInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  cooldownAppIcon: {
    fontSize: 32,
    marginRight: Spacing.sm,
  },
  cooldownAppName: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  cooldownTip: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: 22,
    paddingHorizontal: Spacing.md,
  },
});
