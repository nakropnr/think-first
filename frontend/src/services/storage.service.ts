/**
 * Storage Utility using AsyncStorage
 * 
 * We use the app's existing storage utility which provides:
 * - Type-safe async storage operations
 * - Automatic JSON serialization
 * - Error handling
 * - Cross-platform compatibility (works on web too)
 * 
 * We wrap it here to provide convenient methods specific to our app's data.
 */

import { storage } from '@/src/utils/storage';
import { ProtectedApp, Settings, Statistics, ChallengeSession } from '@/src/types';
import { STORAGE_KEYS, DEFAULT_SETTINGS } from '@/src/constants';
import { getLocalDateString } from './time.service';

/**
 * Generic get function with type safety
 * 
 * @param key - Storage key
 * @param defaultValue - Value to return if key doesn't exist
 * @returns Parsed value or default
 */
async function getItem<T>(key: string, defaultValue: T): Promise<T> {
  try {
    const value = await storage.getItem(key, null);
    if (value !== null) {
      return value as T;
    }
    return defaultValue;
  } catch (error) {
    console.error(`Error reading ${key} from storage:`, error);
    return defaultValue;
  }
}

/**
 * Generic set function
 * 
 * @param key - Storage key
 * @param value - Value to store (will be JSON stringified automatically)
 */
async function setItem<T>(key: string, value: T): Promise<void> {
  try {
    await storage.setItem(key, value as any);
  } catch (error) {
    console.error(`Error writing ${key} to storage:`, error);
  }
}

/**
 * Remove an item from storage
 */
async function removeItem(key: string): Promise<void> {
  try {
    await storage.removeItem(key);
  } catch (error) {
    console.error(`Error deleting ${key} from storage:`, error);
  }
}

/**
 * Storage Service - Typed methods for our app data
 * 
 * This provides a clean API for the rest of the app to use
 * without worrying about storage keys or parsing.
 * 
 * Note: All methods are async since we use AsyncStorage
 */
export const StorageService = {
  /**
   * Protected Apps
   */
  getProtectedApps: async (): Promise<ProtectedApp[]> => {
    return await getItem<ProtectedApp[]>(STORAGE_KEYS.PROTECTED_APPS, []);
  },

  setProtectedApps: async (apps: ProtectedApp[]): Promise<void> => {
    await setItem(STORAGE_KEYS.PROTECTED_APPS, apps);
  },

  /**
   * Settings
   */
  getSettings: async (): Promise<Settings> => {
    return await getItem<Settings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  },

  setSettings: async (settings: Settings): Promise<void> => {
    await setItem(STORAGE_KEYS.SETTINGS, settings);
  },

  /**
   * Statistics
   */
  getStatistics: async (): Promise<Statistics> => {
    const defaultStats: Statistics = {
      blocksToday: 0,
      totalBlocks: 0,
      successfulUnlocks: 0,
      failedAttempts: 0,
      timeSavedMinutes: 0,
      lastResetDate: getLocalDateString(), // Today's local date
    };
    return await getItem<Statistics>(STORAGE_KEYS.STATISTICS, defaultStats);
  },

  setStatistics: async (stats: Statistics): Promise<void> => {
    await setItem(STORAGE_KEYS.STATISTICS, stats);
  },

  /**
   * Challenge Sessions
   */
  getChallengeSessions: async (): Promise<Record<string, ChallengeSession>> => {
    return await getItem<Record<string, ChallengeSession>>(STORAGE_KEYS.CHALLENGE_SESSIONS, {});
  },

  setChallengeSessions: async (sessions: Record<string, ChallengeSession>): Promise<void> => {
    await setItem(STORAGE_KEYS.CHALLENGE_SESSIONS, sessions);
  },

  /**
   * Utility Methods
   */
  clearAllData: async (): Promise<void> => {
    await removeItem(STORAGE_KEYS.PROTECTED_APPS);
    await removeItem(STORAGE_KEYS.SETTINGS);
    await removeItem(STORAGE_KEYS.STATISTICS);
    await removeItem(STORAGE_KEYS.CHALLENGE_SESSIONS);
  },

  // Check if this is the first time the app is opened
  isFirstLaunch: async (): Promise<boolean> => {
    const settings = await StorageService.getSettings();
    return settings.isFirstLaunch;
  },

  // Mark onboarding as complete
  completeOnboarding: async (): Promise<void> => {
    const settings = await StorageService.getSettings();
    settings.isFirstLaunch = false;
    await StorageService.setSettings(settings);
  },
};
