/**
 * Type Definitions for Think First App
 * 
 * These types define the shape of our data throughout the application.
 * TypeScript will help us catch errors and provide better autocomplete.
 */

/**
 * Represents an app that can be protected
 * 
 * @property id - Unique identifier for the app
 * @property name - Display name of the app (e.g., "Instagram")
 * @property packageName - Android package identifier (e.g., "com.instagram.android")
 * @property icon - Base64 encoded image or URI to app icon
 * @property isProtected - Whether this app is currently being protected
 * @property unlockUntil - Timestamp when the app will re-lock (null if locked)
 * @property blockedCount - How many times this app has been blocked today
 */
export interface ProtectedApp {
  id: string;
  name: string;
  packageName: string;
  icon: string | null;
  isProtected: boolean;
  unlockUntil: number | null; // Unix timestamp in milliseconds
  blockedCount: number;
}

/**
 * Math difficulty levels
 * 
 * Easy: Single-digit addition/subtraction (e.g., 7 + 5)
 * Medium: Multiplication/division (e.g., 8 × 6)
 * Hard: Mixed operations with larger numbers (e.g., 15 × 4 - 12)
 */
export type Difficulty = 'easy' | 'medium' | 'hard';

/**
 * UI theme preference
 */
export type ThemeMode = 'light' | 'dark' | 'system';

/**
 * Optional daily protection schedule window (minutes since local midnight)
 */
export interface ProtectionSchedule {
  enabled: boolean;
  startMinutes: number; // 0..1439 (e.g. 540 = 09:00)
  endMinutes: number;   // 0..1439 (e.g. 1020 = 17:00)
}

/**
 * Application settings configured by the user
 * 
 * @property difficulty - Math problem difficulty level
 * @property unlockDuration - How long (in minutes) an app stays unlocked
 * @property maxAttempts - Number of wrong answers before cooldown
 * @property cooldownDuration - How long (in minutes) to wait after max attempts
 * @property isFirstLaunch - Whether the user has completed onboarding
 * @property hapticsEnabled - Whether tactile feedback is enabled
 * @property theme - Light, dark, or system color scheme
 * @property schedule - Optional scheduled protection window
 */
export interface Settings {
  difficulty: Difficulty;
  unlockDuration: number; // minutes
  maxAttempts: number;
  cooldownDuration: number; // minutes
  isFirstLaunch: boolean;
  hapticsEnabled: boolean;
  theme: ThemeMode;
  schedule: ProtectionSchedule;
}

/**
 * Tracks the current challenge session for an app
 * 
 * When a user tries to open a protected app, we create a session
 * to track their attempts and cooldown status.
 * 
 * @property appId - ID of the app being challenged
 * @property attempts - Number of failed attempts in this session
 * @property cooldownUntil - Timestamp when cooldown ends (null if not in cooldown)
 * @property lastAttempt - Timestamp of the last attempt
 */
export interface ChallengeSession {
  appId: string;
  attempts: number;
  cooldownUntil: number | null; // Unix timestamp
  lastAttempt: number; // Unix timestamp
}

/**
 * Per-day activity entry for weekly chart and streak calculation
 */
export interface DailyStatEntry {
  date: string; // Local YYYY-MM-DD
  blocks: number;
  timeSavedMinutes: number;
}

/**
 * User statistics for motivational dashboard
 * 
 * @property blocksToday - Number of times user was shown lock screen today
 * @property totalBlocks - All-time total blocks
 * @property successfulUnlocks - Times user solved the challenge correctly
 * @property failedAttempts - Times user answered incorrectly
 * @property timeSavedMinutes - Estimated minutes saved from blocking
 * @property lastResetDate - Local YYYY-MM-DD date string of last daily reset
 * @property currentStreak - Consecutive local days with at least 1 block
 * @property bestStreak - Highest achieved daily streak
 * @property dailyHistory - Rolling recent daily activity entries
 */
export interface Statistics {
  blocksToday: number;
  totalBlocks: number;
  successfulUnlocks: number;
  failedAttempts: number;
  timeSavedMinutes: number;
  lastResetDate: string; // Local YYYY-MM-DD
  currentStreak: number;
  bestStreak: number;
  dailyHistory: DailyStatEntry[];
}

/**
 * Math problem for the lock screen challenge
 * 
 * @property question - The math problem as a string (e.g., "8 × 6 = ?")
 * @property answer - The correct numerical answer
 * @property difficulty - The difficulty level of this problem
 */
export interface MathProblem {
  question: string;
  answer: number;
  difficulty: Difficulty;
}

/**
 * List of common distracting apps to suggest to users
 * Makes initial setup easier
 */
export interface SuggestedApp {
  name: string;
  packageName: string;
  icon: string; // Emoji or icon name for now
}

/**
 * Native Android app-lock permission status
 * (UsageStatsManager + Display Over Other Apps — no AccessibilityService)
 */
export interface AppLockPermissions {
  usageStatsGranted: boolean;
  overlayPermissionGranted: boolean;
  batteryOptimizationIgnored: boolean;
  isMonitoringActive: boolean;
  canDetectApps: boolean;
  isNativeSupported: boolean;
}

/**
 * User-launchable app installed on the Android device
 */
export interface InstalledApp {
  name: string;
  packageName: string;
  icon?: string | null;
}
