/**
 * Statistics Store using Zustand
 * 
 * This store tracks user statistics for the motivational dashboard:
 * - How many apps blocked today/total
 * - Success rate
 * - Time saved
 */

import { create } from 'zustand';
import { DailyStatEntry, Statistics } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';
import {
  getLocalDateString,
  getRecentLocalDates,
  getShortWeekdayLabel,
} from '@/src/services/time.service';

const MAX_HISTORY_DAYS = 30;

export interface WeeklyActivityBar {
  date: string;
  label: string;
  blocks: number;
  isToday: boolean;
  heightPct: number;
}

export interface MotivationalBanner {
  emoji: string;
  message: string;
}

/**
 * Compute consecutive-day focus streak ending today (or yesterday if today
 * has no blocks yet so a streak stays alive until end of day).
 */
export function calculateCurrentStreak(
  dailyHistory: DailyStatEntry[],
  referenceDate: Date = new Date()
): number {
  const activeDates = new Set(
    dailyHistory.filter((entry) => entry.blocks > 0).map((entry) => entry.date)
  );
  if (activeDates.size === 0) return 0;

  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const day = referenceDate.getDate();

  const todayStr = getLocalDateString(referenceDate);
  const startOffset = activeDates.has(todayStr) ? 0 : 1;

  let streak = 0;
  for (let offset = startOffset; offset < 365; offset++) {
    const checkStr = getLocalDateString(new Date(year, month, day - offset));
    if (activeDates.has(checkStr)) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Build rolling 7-day activity chart bars with normalized height percentages.
 */
export function buildWeeklyActivityBars(
  dailyHistory: DailyStatEntry[],
  referenceDate: Date = new Date()
): WeeklyActivityBar[] {
  const todayStr = getLocalDateString(referenceDate);
  const dates = getRecentLocalDates(7, referenceDate);
  const byDate = new Map(dailyHistory.map((e) => [e.date, e.blocks]));

  const items = dates.map((date) => ({
    date,
    label: getShortWeekdayLabel(date),
    blocks: byDate.get(date) ?? 0,
    isToday: date === todayStr,
  }));

  const maxBlocks = Math.max(1, ...items.map((item) => item.blocks));
  return items.map((item) => ({
    ...item,
    heightPct:
      item.blocks > 0
        ? Math.max(14, Math.round((item.blocks / maxBlocks) * 100))
        : 6,
  }));
}

/**
 * Pick a motivational message tier based on today's blocks and reclaimed time.
 */
export function getMotivationalMessage(
  blocksToday: number,
  timeSaved: number
): MotivationalBanner {
  if (blocksToday === 0) {
    return {
      emoji: '🎯',
      message: 'Ready to take control of your time?',
    };
  }
  if (blocksToday < 3) {
    return {
      emoji: '🌱',
      message: 'Great start! Every block is a win.',
    };
  }
  if (blocksToday < 7) {
    return {
      emoji: '💪',
      message: `You're building focus! ${timeSaved} minutes reclaimed.`,
    };
  }
  if (blocksToday < 15) {
    return {
      emoji: '🌟',
      message: "You're doing amazing! Keep the momentum going.",
    };
  }
  return {
    emoji: '🚀',
    message: "Incredible focus today! You're unstoppable.",
  };
}

function upsertDailyHistory(
  history: DailyStatEntry[],
  date: string,
  delta: { blocks?: number; timeSavedMinutes?: number }
): DailyStatEntry[] {
  const existingIdx = history.findIndex((entry) => entry.date === date);
  const next = [...history];

  if (existingIdx >= 0) {
    const current = next[existingIdx];
    next[existingIdx] = {
      ...current,
      blocks: current.blocks + (delta.blocks ?? 0),
      timeSavedMinutes: current.timeSavedMinutes + (delta.timeSavedMinutes ?? 0),
    };
  } else {
    next.push({
      date,
      blocks: delta.blocks ?? 0,
      timeSavedMinutes: delta.timeSavedMinutes ?? 0,
    });
  }

  return next
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-MAX_HISTORY_DAYS);
}

interface StatisticsState {
  stats: Statistics;
  isLoading: boolean;
  
  // Actions
  loadStats: () => Promise<void>;
  incrementBlocks: () => Promise<void>;
  incrementSuccessfulUnlocks: () => Promise<void>;
  incrementFailedAttempts: () => Promise<void>;
  addTimeSaved: (minutes: number) => Promise<void>;
  /**
   * Reset daily stats if a new local day has started.
   * Returns true if a rollover occurred so the App Lifecycle module can reset daily per-app counts.
   */
  checkAndResetDaily: (now?: number) => Promise<boolean>;
  resetAllStats: () => Promise<void>;
  
  // Computed values
  getSuccessRate: () => number;
}

/**
 * Create the statistics store
 */
export const useStatisticsStore = create<StatisticsState>((set, get) => {
  const updateStats = async (updater: (prev: Statistics) => Statistics) => {
    let nextStats: Statistics = get().stats;
    set((state) => {
      nextStats = updater(state.stats);
      return { stats: nextStats };
    });
    await StorageService.setStatistics(nextStats);
  };

  return {
    // Initial state
    stats: {
      blocksToday: 0,
      totalBlocks: 0,
      successfulUnlocks: 0,
      failedAttempts: 0,
      timeSavedMinutes: 0,
      lastResetDate: getLocalDateString(),
      currentStreak: 0,
      bestStreak: 0,
      dailyHistory: [],
    },
    isLoading: false,

    /**
     * Load statistics from storage
     */
    loadStats: async () => {
      set({ isLoading: true });
      const loaded = await StorageService.getStatistics();
      const currentStreak = calculateCurrentStreak(loaded.dailyHistory);
      const bestStreak = Math.max(loaded.bestStreak, currentStreak);
      set({
        stats: {
          ...loaded,
          currentStreak,
          bestStreak,
        },
        isLoading: false,
      });
    },

    /**
     * Increment block count (when lock screen is shown)
     */
    incrementBlocks: async () => {
      const today = getLocalDateString();
      await updateStats((prev) => {
        const dailyHistory = upsertDailyHistory(prev.dailyHistory, today, {
          blocks: 1,
        });
        const currentStreak = calculateCurrentStreak(dailyHistory);
        const bestStreak = Math.max(prev.bestStreak, currentStreak);

        return {
          ...prev,
          blocksToday: prev.blocksToday + 1,
          totalBlocks: prev.totalBlocks + 1,
          dailyHistory,
          currentStreak,
          bestStreak,
        };
      });
    },

    /**
     * Increment successful unlocks (correct answer)
     */
    incrementSuccessfulUnlocks: async () => {
      await updateStats((prev) => ({
        ...prev,
        successfulUnlocks: prev.successfulUnlocks + 1,
      }));
    },

    /**
     * Increment failed attempts (wrong answer)
     */
    incrementFailedAttempts: async () => {
      await updateStats((prev) => ({
        ...prev,
        failedAttempts: prev.failedAttempts + 1,
      }));
    },

    /**
     * Add time saved (estimate based on average session length)
     * Assumption: Each resisted block saves ~3 minutes of mindless scrolling
     */
    addTimeSaved: async (minutes: number) => {
      const today = getLocalDateString();
      await updateStats((prev) => ({
        ...prev,
        timeSavedMinutes: prev.timeSavedMinutes + minutes,
        dailyHistory: upsertDailyHistory(prev.dailyHistory, today, {
          timeSavedMinutes: minutes,
        }),
      }));
    },

    /**
     * Check if it's a new day and reset daily stats.
     * Returns true when a local-date rollover happened.
     */
    checkAndResetDaily: async (now: number = Date.now()) => {
      const todayDate = new Date(now);
      const today = getLocalDateString(todayDate); // YYYY-MM-DD in local timezone
      let changed = false;
      let nextStats: Statistics = get().stats;

      set((state) => {
        if (state.stats.lastResetDate !== today) {
          changed = true;
          const currentStreak = calculateCurrentStreak(state.stats.dailyHistory, todayDate);
          nextStats = {
            ...state.stats,
            blocksToday: 0,
            lastResetDate: today,
            currentStreak,
            bestStreak: Math.max(state.stats.bestStreak, currentStreak),
          };
          return { stats: nextStats };
        }
        return state;
      });

      if (changed) {
        await StorageService.setStatistics(nextStats);
      }
      return changed;
    },

    /**
     * Reset all statistics (from settings)
     */
    resetAllStats: async () => {
      const today = getLocalDateString();
      const newStats: Statistics = {
        blocksToday: 0,
        totalBlocks: 0,
        successfulUnlocks: 0,
        failedAttempts: 0,
        timeSavedMinutes: 0,
        lastResetDate: today,
        currentStreak: 0,
        bestStreak: 0,
        dailyHistory: [],
      };
      set({ stats: newStats });
      await StorageService.setStatistics(newStats);
    },

    /**
     * Calculate success rate as a percentage
     * 
     * @returns Success rate (0-100)
     */
    getSuccessRate: () => {
      const state = get();
      const total = state.stats.successfulUnlocks + state.stats.failedAttempts;
      
      if (total === 0) {
        return 0; // No attempts yet
      }
      
      return Math.round((state.stats.successfulUnlocks / total) * 100);
    },
  };
});
