/**
 * Onboarding Screen (Milestone 7)
 * 
 * First-time setup wizard shown to new users.
 * Explains the app concept and guides them through initial setup.
 * 
 * Uses a step-based approach with clear progression.
 */

import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Typography, Spacing, BorderRadius } from '@/src/constants';
import { useSettingsStore } from '@/src/stores/settings.store';
import { Difficulty } from '@/src/types';

const STEPS = ['welcome', 'concept', 'difficulty', 'ready'] as const;
type Step = typeof STEPS[number];

const DIFFICULTIES: { value: Difficulty; label: string; example: string; emoji: string }[] = [
  { value: 'easy', label: 'Easy', example: '7 + 5 = ?', emoji: '🌱' },
  { value: 'medium', label: 'Medium', example: '8 × 6 = ?', emoji: '💪' },
  { value: 'hard', label: 'Hard', example: '15 × 4 - 12 = ?', emoji: '🔥' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { updateDifficulty, completeOnboarding } = useSettingsStore();
  const [currentStep, setCurrentStep] = useState<Step>('welcome');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('medium');

  const stepIndex = STEPS.indexOf(currentStep);
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  const handleNext = async () => {
    if (currentStep === 'ready') {
      // Save settings and finish onboarding
      await updateDifficulty(selectedDifficulty);
      await completeOnboarding();
      router.replace('/(tabs)');
    } else {
      const nextIndex = stepIndex + 1;
      setCurrentStep(STEPS[nextIndex]);
    }
  };

  const handleSkip = async () => {
    await completeOnboarding();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Progress Bar */}
      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBar, { width: `${progress}%` }]} />
      </View>

      {/* Skip button */}
      <TouchableOpacity
        style={styles.skipButton}
        onPress={handleSkip}
        testID="onboarding-skip"
      >
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* WELCOME STEP */}
        {currentStep === 'welcome' && (
          <View style={styles.stepContainer} testID="step-welcome">
            <Text style={styles.emoji}>🧠</Text>
            <Text style={styles.title}>Welcome to{'\n'}Think First</Text>
            <Text style={styles.subtitle}>
              Reduce mindless scrolling with a simple math challenge before opening distracting apps.
            </Text>
            <View style={styles.benefitList}>
              <BenefitItem icon="psychology" text="Build mindful habits" />
              <BenefitItem icon="schedule" text="Save time daily" />
              <BenefitItem icon="favorite" text="Feel better about screen time" />
            </View>
          </View>
        )}

        {/* CONCEPT STEP */}
        {currentStep === 'concept' && (
          <View style={styles.stepContainer} testID="step-concept">
            <Text style={styles.emoji}>💡</Text>
            <Text style={styles.title}>How it works</Text>
            <View style={styles.stepList}>
              <StepItem
                number={1}
                title="Choose apps to protect"
                description="Instagram, TikTok, Reddit, or any app you want to think twice about."
              />
              <StepItem
                number={2}
                title="Solve a math problem"
                description="Every time you open a protected app, solve a quick math challenge."
              />
              <StepItem
                number={3}
                title="Get a timed unlock"
                description="Solve correctly and use the app for 10 minutes. Then it locks again."
              />
              <StepItem
                number={4}
                title="Build the habit"
                description="Track blocks, time saved, and build a mindful relationship with your phone."
              />
            </View>
          </View>
        )}

        {/* DIFFICULTY STEP */}
        {currentStep === 'difficulty' && (
          <View style={styles.stepContainer} testID="step-difficulty">
            <Text style={styles.emoji}>🎯</Text>
            <Text style={styles.title}>Pick your difficulty</Text>
            <Text style={styles.subtitle}>
              You can change this later in Settings
            </Text>
            <View style={styles.difficultyList}>
              {DIFFICULTIES.map((diff) => (
                <TouchableOpacity
                  key={diff.value}
                  style={[
                    styles.difficultyCard,
                    selectedDifficulty === diff.value && styles.difficultyCardSelected,
                  ]}
                  onPress={() => setSelectedDifficulty(diff.value)}
                  testID={`difficulty-${diff.value}`}
                >
                  <Text style={styles.difficultyEmoji}>{diff.emoji}</Text>
                  <View style={styles.difficultyInfo}>
                    <Text style={styles.difficultyLabel}>{diff.label}</Text>
                    <Text style={styles.difficultyExample}>{diff.example}</Text>
                  </View>
                  {selectedDifficulty === diff.value && (
                    <MaterialIcons name="check-circle" size={28} color={Colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* READY STEP */}
        {currentStep === 'ready' && (
          <View style={styles.stepContainer} testID="step-ready">
            <Text style={styles.emoji}>🚀</Text>
            <Text style={styles.title}>You&apos;re all set!</Text>
            <Text style={styles.subtitle}>
              Time to add your first app and start building better habits.
            </Text>
            <View style={styles.readyCard}>
              <MaterialIcons name="lightbulb" size={28} color={Colors.warning} />
              <View style={styles.readyTextContainer}>
                <Text style={styles.readyTitle}>Pro Tip</Text>
                <Text style={styles.readyText}>
                  Start with 1-2 apps that steal your focus most. You can add more later.
                </Text>
              </View>
            </View>
            <View style={styles.readyCard}>
              <MaterialIcons name="info" size={28} color={Colors.primary} />
              <View style={styles.readyTextContainer}>
                <Text style={styles.readyTitle}>Preview Mode</Text>
                <Text style={styles.readyText}>
                  App auto-blocking requires a native Android build. In preview, use the play button
                  to test the lock screen manually.
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Navigation buttons */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.nextButton}
          onPress={handleNext}
          testID="onboarding-next"
        >
          <Text style={styles.nextButtonText}>
            {currentStep === 'ready' ? 'Get Started' : 'Continue'}
          </Text>
          <MaterialIcons
            name={currentStep === 'ready' ? 'rocket-launch' : 'arrow-forward'}
            size={20}
            color={Colors.background}
          />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function BenefitItem({ icon, text }: { icon: React.ComponentProps<typeof MaterialIcons>['name']; text: string }) {
  return (
    <View style={styles.benefitItem}>
      <View style={styles.benefitIconWrapper}>
        <MaterialIcons name={icon} size={20} color={Colors.primary} />
      </View>
      <Text style={styles.benefitText}>{text}</Text>
    </View>
  );
}

function StepItem({ number, title, description }: { number: number; title: string; description: string }) {
  return (
    <View style={styles.stepItem}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <View style={styles.stepItemContent}>
        <Text style={styles.stepItemTitle}>{title}</Text>
        <Text style={styles.stepItemDescription}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: Colors.surfaceDark,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  skipButton: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    padding: Spacing.sm,
    zIndex: 10,
  },
  skipText: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.semibold,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing['2xl'],
  },
  stepContainer: {
    alignItems: 'center',
    paddingTop: Spacing.xl,
  },
  emoji: {
    fontSize: 72,
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  subtitle: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.md,
  },
  // Welcome step
  benefitList: {
    width: '100%',
    gap: Spacing.md,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    gap: Spacing.md,
  },
  benefitIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  benefitText: {
    fontSize: Typography.sizes.base,
    color: Colors.text,
    fontWeight: Typography.weights.medium,
    flex: 1,
  },
  // Concept step
  stepList: {
    width: '100%',
    gap: Spacing.md,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumberText: {
    color: Colors.background,
    fontWeight: Typography.weights.bold,
    fontSize: Typography.sizes.base,
  },
  stepItemContent: {
    flex: 1,
    paddingTop: 4,
  },
  stepItemTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: 4,
  },
  stepItemDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  // Difficulty step
  difficultyList: {
    width: '100%',
    gap: Spacing.md,
  },
  difficultyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    gap: Spacing.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  difficultyCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight + '20',
  },
  difficultyEmoji: {
    fontSize: 36,
  },
  difficultyInfo: {
    flex: 1,
  },
  difficultyLabel: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: 2,
  },
  difficultyExample: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  } as any,
  // Ready step
  readyCard: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    gap: Spacing.md,
    marginBottom: Spacing.sm,
    alignItems: 'flex-start',
  },
  readyTextContainer: {
    flex: 1,
  },
  readyTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: 2,
  },
  readyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  // Bottom bar
  bottomBar: {
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  nextButton: {
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  nextButtonText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.background,
  },
});
