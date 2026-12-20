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
import { Settings, Difficulty, ThemeMode, ProtectionSchedule } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';
import { syncProtectionSchedule } from '@/src/services/app-lock.service';
import { DEFAULT_SETTINGS } from '@/src/constants';

let writeQueue: Promise<void> = Promise.resolve();
function enqueueWrite(task: () => Promise<void>): Promise<void> {
  writeQueue = writeQueue.then(task, task);
  return writeQueue;
}

function cloneDefaultSettings(): Settings {
  return {
    ...DEFAULT_SETTINGS,
    schedule: { ...DEFAULT_SETTINGS.schedule },
  };
}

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
  updateHapticsEnabled: (enabled: boolean) => Promise<void>;
  updateTheme: (theme: ThemeMode) => Promise<void>;
  updateSchedule: (schedule: Partial<ProtectionSchedule>) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  resetSettings: () => Promise<void>;
  
  // Load settings from storage (called on app start)
  loadSettings: () => Promise<void>;
}

/**
 * Create the settings store
 */
export const useSettingsStore = create<SettingsState>((set) => {
  const applySettingsPatch = async (
    patch: Partial<Settings>,
    shouldSyncSchedule = false
  ) => {
    let nextSettings: Settings = cloneDefaultSettings();
    set((state) => {
      nextSettings = { ...state.settings, ...patch };
      return { settings: nextSettings };
    });
    await enqueueWrite(async () => {
      await StorageService.setSettings(nextSettings);
      if (shouldSyncSchedule) {
        await syncProtectionSchedule(nextSettings.schedule);
      }
    });
  };

  return {
    // Initial state - will be loaded from storage
    settings: cloneDefaultSettings(),
    isLoading: false,

    /**
     * Update math difficulty level
     */
    updateDifficulty: async (difficulty: Difficulty) => {
      await applySettingsPatch({ difficulty });
    },

    /**
     * Update how long apps stay unlocked
     */
    updateUnlockDuration: async (minutes: number) => {
      await applySettingsPatch({ unlockDuration: minutes });
    },

    /**
     * Update max attempts before cooldown
     */
    updateMaxAttempts: async (attempts: number) => {
      await applySettingsPatch({ maxAttempts: attempts });
    },

    /**
     * Update cooldown duration
     */
    updateCooldownDuration: async (minutes: number) => {
      await applySettingsPatch({ cooldownDuration: minutes });
    },

    /**
     * Toggle haptic feedback on/off
     */
    updateHapticsEnabled: async (hapticsEnabled: boolean) => {
      await applySettingsPatch({ hapticsEnabled });
    },

    /**
     * Update light/dark/system theme preference
     */
    updateTheme: async (theme: ThemeMode) => {
      await applySettingsPatch({ theme });
    },

    /**
     * Update scheduled protection window and sync natively
     */
    updateSchedule: async (schedulePatch: Partial<ProtectionSchedule>) => {
      let nextSettings: Settings = cloneDefaultSettings();
      set((state) => {
        nextSettings = {
          ...state.settings,
          schedule: {
            ...state.settings.schedule,
            ...schedulePatch,
          },
        };
        return { settings: nextSettings };
      });
      await enqueueWrite(async () => {
        await StorageService.setSettings(nextSettings);
        await syncProtectionSchedule(nextSettings.schedule);
      });
    },

    /**
     * Mark onboarding as complete
     */
    completeOnboarding: async () => {
      await applySettingsPatch({ isFirstLaunch: false });
    },

    /**
     * Reset to default settings
     */
    resetSettings: async () => {
      const nextSettings = cloneDefaultSettings();
      set({ settings: nextSettings });
      await enqueueWrite(async () => {
        await StorageService.setSettings(nextSettings);
        await syncProtectionSchedule(nextSettings.schedule);
      });
    },

    /**
     * Load settings from storage
     * (Called when app starts)
     */
    loadSettings: async () => {
      set({ isLoading: true });
      const settings = await StorageService.getSettings();
      set({ settings, isLoading: false });
      await syncProtectionSchedule(settings.schedule);
    },
  };
});
