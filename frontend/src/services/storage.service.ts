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
import type { StorageItemValue } from '@/src/utils/storage/storage-base';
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
async function getItem<T extends StorageItemValue>(key: string, defaultValue: T): Promise<T> {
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
async function setItem<T extends StorageItemValue>(key: string, value: T): Promise<void> {
  try {
    await storage.setItem(key, value);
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
   * Merges stored fields with DEFAULT_SETTINGS so schema additions
   * always receive valid defaults and the shared constant is never mutated.
   */
  getSettings: async (): Promise<Settings> => {
    const stored = await getItem<Partial<Settings> | null>(STORAGE_KEYS.SETTINGS, null);
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      return {
        ...DEFAULT_SETTINGS,
        ...stored,
        schedule: {
          ...DEFAULT_SETTINGS.schedule,
          ...(stored.schedule && typeof stored.schedule === 'object'
            ? stored.schedule
            : {}),
        },
      };
    }
    return {
      ...DEFAULT_SETTINGS,
      schedule: { ...DEFAULT_SETTINGS.schedule },
    };
  },

  setSettings: async (settings: Settings): Promise<void> => {
    await setItem(STORAGE_KEYS.SETTINGS, settings);
  },

  /**
   * Statistics
   * Merges stored fields with defaults for safe schema evolution.
   */
  getStatistics: async (): Promise<Statistics> => {
    const defaultStats: Statistics = {
      blocksToday: 0,
      totalBlocks: 0,
      successfulUnlocks: 0,
      failedAttempts: 0,
      timeSavedMinutes: 0,
      lastResetDate: getLocalDateString(), // Today's local date
      currentStreak: 0,
      bestStreak: 0,
      dailyHistory: [],
    };
    const stored = await getItem<Partial<Statistics> | null>(STORAGE_KEYS.STATISTICS, null);
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      return {
        ...defaultStats,
        ...stored,
        dailyHistory: Array.isArray(stored.dailyHistory) ? stored.dailyHistory : [],
      };
    }
    return defaultStats;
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
};
