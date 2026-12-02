/**
 * Statistics Store using Zustand
 * 
 * This store tracks user statistics for the motivational dashboard:
 * - How many apps blocked today/total
 * - Success rate
 * - Time saved
 */

import { create } from 'zustand';
import { Statistics } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';
import { getLocalDateString } from '@/src/services/time.service';

interface StatisticsState {
  stats: Statistics;
  isLoading: boolean;
  
  // Actions
  loadStats: () => Promise<void>;
  incrementBlocks: () => Promise<void>;
  incrementSuccessfulUnlocks: () => Promise<void>;
  incrementFailedAttempts: () => Promise<void>;
  addTimeSaved: (minutes: number) => Promise<void>;
  checkAndResetDaily: () => Promise<void>; // Reset daily stats if new day
  resetAllStats: () => Promise<void>;
  
  // Computed values
  getSuccessRate: () => number;
}

/**
 * Create the statistics store
 */
export const useStatisticsStore = create<StatisticsState>((set, get) => ({
  // Initial state
  stats: {
    blocksToday: 0,
    totalBlocks: 0,
    successfulUnlocks: 0,
    failedAttempts: 0,
    timeSavedMinutes: 0,
    lastResetDate: getLocalDateString(),
  },
  isLoading: false,

  /**
   * Load statistics from storage
   */
  loadStats: async () => {
    set({ isLoading: true });
    const stats = await StorageService.getStatistics();
    set({ stats, isLoading: false });
  },

  /**
   * Increment block count (when lock screen is shown)
   */
  incrementBlocks: async () => {
    const currentStats = get().stats;
    const newStats = {
      ...currentStats,
      blocksToday: currentStats.blocksToday + 1,
      totalBlocks: currentStats.totalBlocks + 1,
    };
    await StorageService.setStatistics(newStats);
    set({ stats: newStats });
  },

  /**
   * Increment successful unlocks (correct answer)
   */
  incrementSuccessfulUnlocks: async () => {
    const currentStats = get().stats;
    const newStats = {
      ...currentStats,
      successfulUnlocks: currentStats.successfulUnlocks + 1,
    };
    await StorageService.setStatistics(newStats);
    set({ stats: newStats });
  },

  /**
   * Increment failed attempts (wrong answer)
   */
  incrementFailedAttempts: async () => {
    const currentStats = get().stats;
    const newStats = {
      ...currentStats,
      failedAttempts: currentStats.failedAttempts + 1,
    };
    await StorageService.setStatistics(newStats);
    set({ stats: newStats });
  },

  /**
   * Add time saved (estimate based on average session length)
   * Assumption: Each block saves ~3 minutes of mindless scrolling
   */
  addTimeSaved: async (minutes: number) => {
    const currentStats = get().stats;
    const newStats = {
      ...currentStats,
      timeSavedMinutes: currentStats.timeSavedMinutes + minutes,
    };
    await StorageService.setStatistics(newStats);
    set({ stats: newStats });
  },

  /**
   * Check if it's a new day and reset daily stats
   * Should be called when app opens
   */
  checkAndResetDaily: async () => {
    const currentStats = get().stats;
    const today = getLocalDateString(); // YYYY-MM-DD in local timezone
    
    // If it's a new day, reset daily stats
    if (currentStats.lastResetDate !== today) {
      const newStats = {
        ...currentStats,
        blocksToday: 0,
        lastResetDate: today,
      };
      await StorageService.setStatistics(newStats);
      set({ stats: newStats });
    }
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
    };
    await StorageService.setStatistics(newStats);
    set({ stats: newStats });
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
}));
