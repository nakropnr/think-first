/**
 * Onboarding Screen (Milestone 7 + Phase 4 theming & haptics)
 */

import { useState, useMemo } from 'react';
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
import { ColorPalette, Typography, Spacing, BorderRadius } from '@/src/constants';
import { useTheme } from '@/src/hooks/use-theme';
import { useSettingsStore } from '@/src/stores/settings.store';
import { HapticsService } from '@/src/services/haptics.service';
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
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { settings, updateSettings } = useSettingsStore();
  const [currentStep, setCurrentStep] = useState<Step>('welcome');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('medium');

  const stepIndex = STEPS.indexOf(currentStep);
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  const handleNext = async () => {
    void HapticsService.selection(settings.hapticsEnabled);
    if (currentStep === 'ready') {
      await updateSettings({
        difficulty: selectedDifficulty,
        isFirstLaunch: false,
      });
      router.replace('/(tabs)');
    } else {
      const nextIndex = stepIndex + 1;
      setCurrentStep(STEPS[nextIndex]);
    }
  };

  const handleSkip = async () => {
    await updateSettings({ isFirstLaunch: false });
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Top Bar: Progress Bar + Skip */}
      <View style={styles.topBar}>
        <View style={styles.progressBarContainer}>
          <View style={[styles.progressBar, { width: `${progress}%` }]} />
        </View>
        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkip}
          testID="onboarding-skip"
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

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
              <BenefitItem icon="psychology" text="Build mindful habits" colors={colors} styles={styles} />
              <BenefitItem icon="schedule" text="Save time daily" colors={colors} styles={styles} />
              <BenefitItem icon="favorite" text="Feel better about screen time" colors={colors} styles={styles} />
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
                styles={styles}
              />
              <StepItem
                number={2}
                title="Solve a math problem"
                description="Every time you open a protected app, solve a quick math challenge."
                styles={styles}
              />
              <StepItem
                number={3}
                title="Get a timed unlock"
                description="Solve correctly and use the app for 10 minutes. Then it locks again."
                styles={styles}
              />
              <StepItem
                number={4}
                title="Build the habit"
                description="Track blocks, streaks, and time saved to build a mindful relationship with your phone."
                styles={styles}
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
                  onPress={() => {
                    void HapticsService.selection(settings.hapticsEnabled);
                    setSelectedDifficulty(diff.value);
                  }}
                  testID={`difficulty-${diff.value}`}
                >
                  <Text style={styles.difficultyEmoji}>{diff.emoji}</Text>
                  <View style={styles.difficultyInfo}>
                    <Text style={styles.difficultyLabel}>{diff.label}</Text>
                    <Text style={styles.difficultyExample}>{diff.example}</Text>
                  </View>
                  {selectedDifficulty === diff.value && (
                    <MaterialIcons name="check-circle" size={28} color={colors.primary} />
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
              <MaterialIcons name="lightbulb" size={28} color={colors.warning} />
              <View style={styles.readyTextContainer}>
                <Text style={styles.readyTitle}>Pro Tip</Text>
                <Text style={styles.readyText}>
                  Start with 1-2 apps that steal your focus most. You can add more later.
                </Text>
              </View>
            </View>
            <View style={styles.readyCard}>
              <MaterialIcons name="info" size={28} color={colors.primary} />
              <View style={styles.readyTextContainer}>
                <Text style={styles.readyTitle}>Preview & Native Mode</Text>
                <Text style={styles.readyText}>
                  On Android builds, grant Usage Access and Display Over Other Apps in the Apps tab to block automatically (banking-app friendly).
                  In Web or Expo Go, tap the play button to test the lock screen.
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
            color={colors.onPrimary}
          />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function BenefitItem({
  icon,
  text,
  colors,
  styles,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  text: string;
  colors: ColorPalette;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.benefitItem}>
      <View style={styles.benefitIconWrapper}>
        <MaterialIcons name={icon} size={20} color={colors.primary} />
      </View>
      <Text style={styles.benefitText}>{text}</Text>
    </View>
  );
}

function StepItem({
  number,
  title,
  description,
  styles,
}: {
  number: number;
  title: string;
  description: string;
  styles: ReturnType<typeof createStyles>;
}) {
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

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: Spacing.md,
      paddingTop: Spacing.sm,
      gap: Spacing.md,
    },
    progressBarContainer: {
      flex: 1,
      height: 4,
      backgroundColor: colors.surfaceDark,
      borderRadius: 2,
      overflow: 'hidden',
    },
    progressBar: {
      height: '100%',
      backgroundColor: colors.primary,
    },
    skipButton: {
      paddingVertical: Spacing.xs,
      paddingHorizontal: Spacing.sm,
    },
    skipText: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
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
      color: colors.text,
      textAlign: 'center',
      marginBottom: Spacing.md,
    },
    subtitle: {
      fontSize: Typography.sizes.base,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 24,
      marginBottom: Spacing.xl,
      paddingHorizontal: Spacing.md,
    },
    benefitList: {
      width: '100%',
      gap: Spacing.md,
    },
    benefitItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      padding: Spacing.md,
      borderRadius: BorderRadius.lg,
      gap: Spacing.md,
    },
    benefitIconWrapper: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primaryLight + '30',
      justifyContent: 'center',
      alignItems: 'center',
    },
    benefitText: {
      fontSize: Typography.sizes.base,
      color: colors.text,
      fontWeight: Typography.weights.medium,
      flex: 1,
    },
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
      backgroundColor: colors.primaryDark,
      justifyContent: 'center',
      alignItems: 'center',
    },
    stepNumberText: {
      color: colors.onPrimary,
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
      color: colors.text,
      marginBottom: 4,
    },
    stepItemDescription: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    difficultyList: {
      width: '100%',
      gap: Spacing.md,
    },
    difficultyCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      padding: Spacing.lg,
      borderRadius: BorderRadius.lg,
      gap: Spacing.md,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    difficultyCardSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight + '25',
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
      color: colors.text,
      marginBottom: 2,
    },
    difficultyExample: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    } as any,
    readyCard: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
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
      color: colors.text,
      marginBottom: 2,
    },
    readyText: {
      fontSize: Typography.sizes.sm,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    bottomBar: {
      padding: Spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
    nextButton: {
      flexDirection: 'row',
      backgroundColor: colors.primaryDark,
      padding: Spacing.md,
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
      justifyContent: 'center',
      gap: Spacing.sm,
    },
    nextButtonText: {
      fontSize: Typography.sizes.lg,
      fontWeight: Typography.weights.semibold,
      color: colors.onPrimary,
    },
  });
