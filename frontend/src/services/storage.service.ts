/**
 * Persistence Module (StorageService)
 *
 * Single persistence seam over AsyncStorage for all Think First data:
 * - Auto JSON serialization with safe schema-default merging
 * - Per-key FIFO serialization queues (no store needs its own writeQueue)
 * - Full clearAllData() barrier draining in-flight writes before wipe
 * - Atomic read-modify-write helper for keyed maps (Challenge Sessions)
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ChallengeSession,
  ProtectedApp,
  Settings,
  Statistics,
} from '@/src/types';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '@/src/constants';
import { getLocalDateString } from './time.service';

const ALL_KEYS = [
  STORAGE_KEYS.PROTECTED_APPS,
  STORAGE_KEYS.SETTINGS,
  STORAGE_KEYS.STATISTICS,
  STORAGE_KEYS.CHALLENGE_SESSIONS,
] as const;

const keyQueues = new Map<string, Promise<void>>();
let clearBarrier: Promise<void> = Promise.resolve();

function enqueueForKey<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = keyQueues.get(key) ?? Promise.resolve();
  const waitFor = Promise.all([clearBarrier, previous]).then(
    () => undefined,
    () => undefined
  );
  const next = waitFor.then(task);
  const settled = next.then(
    () => undefined,
    () => undefined
  );
  keyQueues.set(key, settled);
  return next;
}

async function readJsonRaw<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw) as T | null;
    return parsed !== null ? parsed : fallback;
  } catch (error) {
    console.warn(`[StorageService] read(${key}) failed:`, error);
    return fallback;
  }
}

async function writeJsonRaw<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`[StorageService] write(${key}) failed:`, error);
  }
}

function readJson<T>(key: string, fallback: T): Promise<T> {
  return enqueueForKey(key, () => readJsonRaw(key, fallback));
}

function writeJson<T>(key: string, value: T): Promise<void> {
  return enqueueForKey(key, () => writeJsonRaw(key, value));
}

function normalizeSettings(stored: Partial<Settings> | null): Settings {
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
}

function normalizeStatistics(stored: Partial<Statistics> | null): Statistics {
  const defaultStats: Statistics = {
    blocksToday: 0,
    totalBlocks: 0,
    successfulUnlocks: 0,
    failedAttempts: 0,
    timeSavedMinutes: 0,
    lastResetDate: getLocalDateString(),
    currentStreak: 0,
    bestStreak: 0,
    dailyHistory: [],
  };

  if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
    return {
      ...defaultStats,
      ...stored,
      dailyHistory: Array.isArray(stored.dailyHistory) ? stored.dailyHistory : [],
    };
  }
  return defaultStats;
}

export interface SessionMutationResult<R> {
  nextSessions: Record<string, ChallengeSession>;
  changed: boolean;
  result: R;
}

export const StorageService = {
  getProtectedApps: async (): Promise<ProtectedApp[]> => {
    const stored = await readJson<ProtectedApp[]>(STORAGE_KEYS.PROTECTED_APPS, []);
    return Array.isArray(stored) ? stored : [];
  },

  setProtectedApps: async (apps: ProtectedApp[]): Promise<void> => {
    await writeJson(STORAGE_KEYS.PROTECTED_APPS, apps);
  },

  getSettings: async (): Promise<Settings> => {
    const stored = await readJson<Partial<Settings> | null>(
      STORAGE_KEYS.SETTINGS,
      null
    );
    return normalizeSettings(stored);
  },

  setSettings: async (settings: Settings): Promise<void> => {
    await writeJson(STORAGE_KEYS.SETTINGS, settings);
  },

  getStatistics: async (): Promise<Statistics> => {
    const stored = await readJson<Partial<Statistics> | null>(
      STORAGE_KEYS.STATISTICS,
      null
    );
    return normalizeStatistics(stored);
  },

  setStatistics: async (stats: Statistics): Promise<void> => {
    await writeJson(STORAGE_KEYS.STATISTICS, stats);
  },

  getChallengeSessions: async (): Promise<Record<string, ChallengeSession>> => {
    const stored = await readJson<Record<string, ChallengeSession>>(
      STORAGE_KEYS.CHALLENGE_SESSIONS,
      {}
    );
    return stored && typeof stored === 'object' && !Array.isArray(stored)
      ? stored
      : {};
  },

  setChallengeSessions: async (
    sessions: Record<string, ChallengeSession>
  ): Promise<void> => {
    await writeJson(STORAGE_KEYS.CHALLENGE_SESSIONS, sessions);
  },

  /**
   * Atomically read, mutate, and conditionally persist the challenge_sessions
   * map inside its per-key FIFO queue.
   */
  updateChallengeSessions: async <R>(
    mutator: (
      sessions: Record<string, ChallengeSession>
    ) => SessionMutationResult<R>
  ): Promise<R> => {
    return enqueueForKey(STORAGE_KEYS.CHALLENGE_SESSIONS, async () => {
      const current = await readJsonRaw<Record<string, ChallengeSession>>(
        STORAGE_KEYS.CHALLENGE_SESSIONS,
        {}
      );
      const safeCurrent =
        current && typeof current === 'object' && !Array.isArray(current)
          ? { ...current }
          : {};
      const { nextSessions, changed, result } = mutator(safeCurrent);
      if (changed) {
        await writeJsonRaw(STORAGE_KEYS.CHALLENGE_SESSIONS, nextSessions);
      }
      return result;
    });
  },

  /**
   * Barrier wipe: drains all in-flight per-key queues before removing every
   * key, and holds subsequent operations until the wipe completes.
   */
  clearAllData: async (): Promise<void> => {
    const pending = [clearBarrier, ...keyQueues.values()];
    const wipe = Promise.all(pending)
      .then(
        () => undefined,
        () => undefined
      )
      .then(async () => {
        for (const key of ALL_KEYS) {
          try {
            await AsyncStorage.removeItem(key);
          } catch (error) {
            console.warn(`[StorageService] remove(${key}) failed:`, error);
          }
        }
      });

    clearBarrier = wipe;
    for (const key of ALL_KEYS) {
      keyQueues.set(key, wipe);
    }
    await wipe;
  },
};
