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
 * Application settings configured by the user
 * 
 * @property difficulty - Math problem difficulty level
 * @property unlockDuration - How long (in minutes) an app stays unlocked
 * @property maxAttempts - Number of wrong answers before cooldown
 * @property cooldownDuration - How long (in minutes) to wait after max attempts
 * @property isFirstLaunch - Whether the user has completed onboarding
 */
export interface Settings {
  difficulty: Difficulty;
  unlockDuration: number; // minutes
  maxAttempts: number;
  cooldownDuration: number; // minutes
  isFirstLaunch: boolean;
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
 * User statistics for motivational dashboard
 * 
 * @property blocksToday - Number of times user was shown lock screen today
 * @property totalBlocks - All-time total blocks
 * @property successfulUnlocks - Times user solved the challenge correctly
 * @property failedAttempts - Times user answered incorrectly
 * @property timeSavedMinutes - Estimated minutes saved from blocking
 * @property lastResetDate - ISO date string of last daily reset
 */
export interface Statistics {
  blocksToday: number;
  totalBlocks: number;
  successfulUnlocks: number;
  failedAttempts: number;
  timeSavedMinutes: number;
  lastResetDate: string; // ISO date string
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
