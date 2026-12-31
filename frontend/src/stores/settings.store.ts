/**
 * Settings Store (Deep Patch Interface)
 *
 * Exposes one cohesive `updateSettings(patch)` interface that merges top-level
 * fields and nested `schedule` patches, persists via StorageService, and syncs
 * protection schedule changes natively to Android LockRuleStore.
 */

import { create } from 'zustand';
import { ProtectionSchedule, Settings } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';
import { syncProtectionSchedule } from '@/src/services/app-lock.service';
import { DEFAULT_SETTINGS } from '@/src/constants';

export type SettingsPatch = Partial<Omit<Settings, 'schedule'>> & {
  schedule?: Partial<ProtectionSchedule>;
};

function cloneDefaultSettings(): Settings {
  return {
    ...DEFAULT_SETTINGS,
    schedule: { ...DEFAULT_SETTINGS.schedule },
  };
}

interface SettingsState {
  settings: Settings;
  isLoading: boolean;

  loadSettings: () => Promise<void>;
  updateSettings: (patch: SettingsPatch) => Promise<void>;
  resetSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: cloneDefaultSettings(),
  isLoading: false,

  loadSettings: async () => {
    set({ isLoading: true });
    const settings = await StorageService.getSettings();
    set({ settings, isLoading: false });
    await syncProtectionSchedule(settings.schedule);
  },

  updateSettings: async (patch: SettingsPatch) => {
    const { schedule: schedulePatch, ...topLevelPatch } = patch;
    let nextSettings: Settings = cloneDefaultSettings();

    set((state) => {
      nextSettings = {
        ...state.settings,
        ...topLevelPatch,
        schedule: schedulePatch
          ? { ...state.settings.schedule, ...schedulePatch }
          : state.settings.schedule,
      };
      return { settings: nextSettings };
    });

    await StorageService.setSettings(nextSettings);
    if (schedulePatch !== undefined) {
      await syncProtectionSchedule(nextSettings.schedule);
    }
  },

  resetSettings: async () => {
    const nextSettings = cloneDefaultSettings();
    set({ settings: nextSettings });
    await StorageService.setSettings(nextSettings);
    await syncProtectionSchedule(nextSettings.schedule);
  },
}));
