/**
 * Settings Store using Zustand
 * 
 * Zustand is a lightweight state management library that's simpler than Redux.
 * Think of a store as a "global variable" that any component can read/write,
 * and when it changes, all components using it automatically re-render.
 * 
 * This store manages user settings like difficulty level, timer duration, etc.
 */

import { create } from 'zustand';
import { Settings, Difficulty } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';
import { DEFAULT_SETTINGS } from '@/src/constants';

/**
 * State shape and actions for settings
 */
interface SettingsState {
  // Current settings
  settings: Settings;
  
  // Loading state
  isLoading: boolean;
  
  // Actions (functions that modify the state)
  updateDifficulty: (difficulty: Difficulty) => Promise<void>;
  updateUnlockDuration: (minutes: number) => Promise<void>;
  updateMaxAttempts: (attempts: number) => Promise<void>;
  updateCooldownDuration: (minutes: number) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  resetSettings: () => Promise<void>;
  
  // Load settings from storage (called on app start)
  loadSettings: () => Promise<void>;
}

/**
 * Create the settings store
 * 
 * The first argument to create() is a function that receives:
 * - set: function to update state
 * - get: function to read current state
 */
export const useSettingsStore = create<SettingsState>((set, get) => ({
  // Initial state - will be loaded from storage
  settings: DEFAULT_SETTINGS,
  isLoading: false,

  /**
   * Update math difficulty level
   */
  updateDifficulty: async (difficulty: Difficulty) => {
    const currentSettings = get().settings;
    const newSettings = { ...currentSettings, difficulty };
    await StorageService.setSettings(newSettings);
    set({ settings: newSettings });
  },

  /**
   * Update how long apps stay unlocked
   */
  updateUnlockDuration: async (minutes: number) => {
    const currentSettings = get().settings;
    const newSettings = { ...currentSettings, unlockDuration: minutes };
    await StorageService.setSettings(newSettings);
    set({ settings: newSettings });
  },

  /**
   * Update max attempts before cooldown
   */
  updateMaxAttempts: async (attempts: number) => {
    const currentSettings = get().settings;
    const newSettings = { ...currentSettings, maxAttempts: attempts };
    await StorageService.setSettings(newSettings);
    set({ settings: newSettings });
  },

  /**
   * Update cooldown duration
   */
  updateCooldownDuration: async (minutes: number) => {
    const currentSettings = get().settings;
    const newSettings = { ...currentSettings, cooldownDuration: minutes };
    await StorageService.setSettings(newSettings);
    set({ settings: newSettings });
  },

  /**
   * Mark onboarding as complete
   */
  completeOnboarding: async () => {
    const currentSettings = get().settings;
    const newSettings = { ...currentSettings, isFirstLaunch: false };
    await StorageService.setSettings(newSettings);
    set({ settings: newSettings });
  },

  /**
   * Reset to default settings
   */
  resetSettings: async () => {
    await StorageService.setSettings(DEFAULT_SETTINGS);
    set({ settings: DEFAULT_SETTINGS });
  },

  /**
   * Load settings from storage
   * (Called when app starts)
   */
  loadSettings: async () => {
    set({ isLoading: true });
    const settings = await StorageService.getSettings();
    set({ settings, isLoading: false });
  },
}));
