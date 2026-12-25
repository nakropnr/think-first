/**
 * Application Constants
 * 
 * Centralized place for colors, sizes, and configuration values.
 * This makes it easy to maintain consistent styling and behavior.
 */

import { Settings, SuggestedApp } from '@/src/types';

/**
 * Light Color Palette - Motivational & Encouraging Theme
 * 
 * We use warm, positive colors to create an encouraging atmosphere
 * rather than harsh, restrictive colors that feel punishing.
 */
export const LightColors = {
  // Primary Colors
  primary: '#6366F1',      // Indigo - Calm and focused
  primaryDark: '#4F46E5',  // Darker indigo for pressed states
  primaryLight: '#A5B4FC', // Light indigo for subtle accents
  
  // Success & Encouragement
  success: '#10B981',      // Green - "You did it!"
  successLight: '#D1FAE5', // Light green background
  
  // Warning & Cooldown
  warning: '#F59E0B',      // Amber - "Take a break"
  warningLight: '#FEF3C7', // Light amber background
  
  // Error (gentle, not harsh)
  error: '#EF4444',        // Soft red
  errorLight: '#FEE2E2',   // Light red background
  
  // Neutral Colors
  background: '#FFFFFF',   // White background
  surface: '#F9FAFB',      // Light gray surface
  surfaceDark: '#F3F4F6',  // Slightly darker surface
  
  // Text Colors
  text: '#111827',         // Almost black for main text
  textSecondary: '#6B7280',// Gray for secondary text
  textLight: '#9CA3AF',    // Light gray for hints
  
  // Border & Divider
  border: '#E5E7EB',       // Light gray border
  divider: '#F3F4F6',      // Very light divider
  
  // Special
  overlay: 'rgba(0, 0, 0, 0.5)', // Semi-transparent overlay
  onPrimary: '#FFFFFF',          // High-contrast text/icons placed on solid primary/error fills
};

/**
 * Dark Color Palette - Calm midnight slate & indigo
 */
export const DarkColors: typeof LightColors = {
  primary: '#818CF8',
  primaryDark: '#6366F1',
  primaryLight: '#4F46E5',

  success: '#34D399',
  successLight: '#064E3B',

  warning: '#FBBF24',
  warningLight: '#451A03',

  error: '#F87171',
  errorLight: '#450A0A',

  background: '#0F172A',
  surface: '#1E293B',
  surfaceDark: '#334155',

  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textLight: '#64748B',

  border: '#334155',
  divider: '#273449',

  overlay: 'rgba(0, 0, 0, 0.72)',
  onPrimary: '#FFFFFF',
};

export type ColorPalette = typeof LightColors;

/**
 * Default light palette alias (kept for backwards compatibility)
 */
export const Colors: ColorPalette = LightColors;

/**
 * Typography sizes following 8pt grid system
 */
export const Typography = {
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
};

/**
 * Spacing values following 8pt grid system
 * This creates visual harmony and consistency
 */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
};

/**
 * Border radius values
 */
export const BorderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999, // Fully rounded
};

/**
 * Default settings values
 */
export const DEFAULT_SETTINGS: Settings = {
  difficulty: 'medium',
  unlockDuration: 10, // minutes
  maxAttempts: 3,
  cooldownDuration: 5, // minutes
  isFirstLaunch: true,
  hapticsEnabled: true,
  theme: 'light',
  schedule: {
    enabled: false,
    startMinutes: 9 * 60,  // 9:00 AM
    endMinutes: 17 * 60,   // 5:00 PM
  },
};

/**
 * Common distracting social media and entertainment apps
 * 
 * These are suggested to users during setup for quick configuration.
 * Icons use emoji for now (we'll load real icons from device later)
 */
export const SUGGESTED_APPS: SuggestedApp[] = [
  {
    name: 'Instagram',
    packageName: 'com.instagram.android',
    icon: '📷',
  },
  {
    name: 'TikTok',
    packageName: 'com.zhiliaoapp.musically',
    icon: '🎵',
  },
  {
    name: 'Facebook',
    packageName: 'com.facebook.katana',
    icon: '👥',
  },
  {
    name: 'Twitter / X',
    packageName: 'com.twitter.android',
    icon: '🐦',
  },
  {
    name: 'Reddit',
    packageName: 'com.reddit.frontpage',
    icon: '🤖',
  },
  {
    name: 'YouTube',
    packageName: 'com.google.android.youtube',
    icon: '▶️',
  },
  {
    name: 'Snapchat',
    packageName: 'com.snapchat.android',
    icon: '👻',
  },
  {
    name: 'WhatsApp',
    packageName: 'com.whatsapp',
    icon: '💬',
  },
];

/**
 * Motivational messages shown after successful unlock
 */
export const SUCCESS_MESSAGES = [
  "Amazing! 🎉",
  "You've got this! 💪",
  "Great job! ✨",
  "Nailed it! 🎯",
  "Perfect! 🌟",
  "Well done! 👏",
  "Impressive! 🚀",
  "You're on fire! 🔥",
];

/**
 * Encouraging messages shown after wrong answer
 * (Not harsh, but motivating to try again)
 */
export const RETRY_MESSAGES = [
  "Not quite, try again! 🤔",
  "Close! Give it another shot! 💭",
  "Almost there! Keep going! 🎯",
  "Take your time, you've got this! ⏱️",
  "Think it through! 🧠",
  "One more try! 💪",
];

/**
 * Cooldown messages shown when user hits max attempts
 */
export const COOLDOWN_MESSAGES = [
  "Let's take a mindful break 🧘",
  "Time for a quick breather! 🌬️",
  "Stepping away is okay! ☕",
  "Maybe you don't need this app right now? 🤷",
  "Take a moment to refocus 🎯",
];

/**
 * Storage keys for persistent local storage
 */
export const STORAGE_KEYS = {
  PROTECTED_APPS: 'protected_apps',
  SETTINGS: 'settings',
  STATISTICS: 'statistics',
  CHALLENGE_SESSIONS: 'challenge_sessions',
};

/**
 * Timing constants (in milliseconds)
 */
export const TIMING = {
  LOCK_SCREEN_DELAY: 300,        // Delay before showing lock screen
  TIMER_CHECK_INTERVAL: 1000,    // How often to check timers (1 second)
  ANIMATION_DURATION: 200,       // Standard animation duration
  SUCCESS_MESSAGE_DURATION: 1500, // How long to show success message
};

/**
 * Public Privacy Policy URL (hosted via GitHub Pages from docs/privacy-policy.html)
 */
export const PRIVACY_POLICY_URL =
  'https://nakropnr.github.io/think-first/privacy-policy.html';
