/**
 * Protected Apps Store using Zustand
 * 
 * This store manages the list of apps that are being protected,
 * including their lock/unlock status and timers.
 */

import { create } from 'zustand';
import { InstalledApp, ProtectedApp, SuggestedApp } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';
import { useChallengeStore } from '@/src/stores/challenge.store';
import { syncProtectedApps } from '@/src/services/app-lock.service';

async function persistAndSync(apps: ProtectedApp[]): Promise<void> {
  await StorageService.setProtectedApps(apps);
  await syncProtectedApps(apps);
}

export function normalizePackageName(packageName: string): string {
  return packageName.trim().toLowerCase();
}

export interface CreateProtectedAppInput {
  name: string;
  packageName?: string;
  icon?: string | null;
}

/**
 * Factory for creating a new ProtectedApp with normalized defaults.
 */
export function createProtectedApp({
  name,
  packageName,
  icon,
}: CreateProtectedAppInput): ProtectedApp {
  const trimmedName = name.trim();
  const trimmedPkg = packageName?.trim();
  return {
    id: `app_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    name: trimmedName,
    packageName:
      trimmedPkg && trimmedPkg.length > 0
        ? trimmedPkg
        : `custom.${trimmedName.toLowerCase().replace(/\s+/g, '.')}`,
    icon: icon && icon.trim().length > 0 ? icon.trim() : '📱',
    isProtected: true,
    unlockUntil: null,
    blockedCount: 0,
  };
}

export interface AppCatalogView {
  protectedApps: ProtectedApp[];
  suggestedApps: SuggestedApp[];
  installedApps: InstalledApp[];
}

/**
 * Deduplicate and filter Protected Apps, Suggested Apps, and installed Android
 * device apps against a search query in one cohesive domain function.
 */
export function buildAppCatalog(
  protectedApps: ProtectedApp[],
  suggestedApps: SuggestedApp[],
  installedApps: InstalledApp[],
  searchQuery: string
): AppCatalogView {
  const addedPackages = new Set(
    protectedApps.map((app) => normalizePackageName(app.packageName))
  );
  const availableSuggestions = suggestedApps.filter(
    (s) => !addedPackages.has(normalizePackageName(s.packageName))
  );

  const excludedForInstalled = new Set<string>([
    ...addedPackages,
    ...suggestedApps.map((s) => normalizePackageName(s.packageName)),
  ]);
  const availableInstalled = installedApps.filter(
    (item) => !excludedForInstalled.has(normalizePackageName(item.packageName))
  );

  const query = searchQuery.trim().toLowerCase();
  if (!query) {
    return {
      protectedApps,
      suggestedApps: availableSuggestions,
      installedApps: availableInstalled,
    };
  }

  return {
    protectedApps: protectedApps.filter(
      (app) =>
        app.name.toLowerCase().includes(query) ||
        app.packageName.toLowerCase().includes(query)
    ),
    suggestedApps: availableSuggestions.filter((s) =>
      s.name.toLowerCase().includes(query)
    ),
    installedApps: availableInstalled.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.packageName.toLowerCase().includes(query)
    ),
  };
}

interface AppsState {
  // List of protected apps
  apps: ProtectedApp[];
  
  // Loading state (when fetching installed apps)
  isLoading: boolean;
  
  // Actions
  loadApps: () => Promise<void>;
  addApp: (app: ProtectedApp) => Promise<boolean>;
  removeApp: (appId: string) => Promise<void>;
  toggleProtection: (appId: string) => Promise<void>;
  unlockApp: (appId: string, durationMinutes: number) => Promise<void>;
  lockApp: (appId: string) => Promise<void>;
  incrementBlockCount: (appId: string) => Promise<void>;
  resetDailyBlockCounts: () => Promise<void>;
  checkAndUpdateTimers: (now?: number) => Promise<void>; // Check if any timers expired
  getAppByPackageName: (packageName: string) => ProtectedApp | undefined;
}

/**
 * Create the apps store
 */
export const useAppsStore = create<AppsState>((set, get) => ({
  // Initial state
  apps: [],
  isLoading: false,

  /**
   * Load apps from storage
   */
  loadApps: async () => {
    set({ isLoading: true });
    const apps = await StorageService.getProtectedApps();
    set({ apps, isLoading: false });
    await syncProtectedApps(apps);
  },

  /**
   * Add a new app to protection.
   * Deduplicates by both id and normalized packageName.
   * Returns true if added, false if a duplicate already exists.
   */
  addApp: async (app: ProtectedApp) => {
    const normalizedPkg = normalizePackageName(app.packageName);
    const cleanedApp: ProtectedApp = {
      ...app,
      name: app.name.trim(),
      packageName: app.packageName.trim(),
    };

    let added = false;
    let nextApps: ProtectedApp[] = [];

    set((state) => {
      const exists = state.apps.some(
        (a) =>
          a.id === cleanedApp.id ||
          (normalizedPkg.length > 0 &&
            normalizePackageName(a.packageName) === normalizedPkg)
      );
      if (exists) {
        return state;
      }
      added = true;
      nextApps = [...state.apps, cleanedApp];
      return { apps: nextApps };
    });

    if (!added) {
      return false;
    }

    await persistAndSync(nextApps);
    return true;
  },

  /**
   * Remove an app from protection and clean up any challenge session
   */
  removeApp: async (appId: string) => {
    let nextApps: ProtectedApp[] = [];
    set((state) => {
      nextApps = state.apps.filter((app) => app.id !== appId);
      return { apps: nextApps };
    });
    await Promise.all([
      persistAndSync(nextApps),
      useChallengeStore.getState().clearAppSession(appId),
    ]);
  },

  /**
   * Toggle protection on/off for an app
   */
  toggleProtection: async (appId: string) => {
    let nextApps: ProtectedApp[] = [];
    set((state) => {
      nextApps = state.apps.map((app) =>
        app.id === appId
          ? { ...app, isProtected: !app.isProtected }
          : app
      );
      return { apps: nextApps };
    });
    await persistAndSync(nextApps);
  },

  /**
   * Unlock an app for a specific duration
   * 
   * @param appId - ID of the app to unlock
   * @param durationMinutes - How long to keep it unlocked
   */
  unlockApp: async (appId: string, durationMinutes: number) => {
    const unlockUntil = Date.now() + durationMinutes * 60 * 1000;
    let nextApps: ProtectedApp[] = [];

    set((state) => {
      nextApps = state.apps.map((app) =>
        app.id === appId
          ? { ...app, unlockUntil }
          : app
      );
      return { apps: nextApps };
    });
    await persistAndSync(nextApps);
  },

  /**
   * Lock an app immediately
   */
  lockApp: async (appId: string) => {
    let nextApps: ProtectedApp[] = [];
    set((state) => {
      nextApps = state.apps.map((app) =>
        app.id === appId
          ? { ...app, unlockUntil: null }
          : app
      );
      return { apps: nextApps };
    });
    await persistAndSync(nextApps);
  },

  /**
   * Increment the block count for an app
   * (Called when user is shown the lock screen)
   */
  incrementBlockCount: async (appId: string) => {
    let nextApps: ProtectedApp[] = [];
    set((state) => {
      nextApps = state.apps.map((app) =>
        app.id === appId
          ? { ...app, blockedCount: app.blockedCount + 1 }
          : app
      );
      return { apps: nextApps };
    });
    await StorageService.setProtectedApps(nextApps);
  },

  /**
   * Reset daily per-app block counts when local midnight rolls over
   */
  resetDailyBlockCounts: async () => {
    let hasChanges = false;
    let nextApps: ProtectedApp[] = [];

    set((state) => {
      nextApps = state.apps.map((app) => {
        if (app.blockedCount > 0) {
          hasChanges = true;
          return { ...app, blockedCount: 0 };
        }
        return app;
      });
      return hasChanges ? { apps: nextApps } : state;
    });

    if (hasChanges) {
      await StorageService.setProtectedApps(nextApps);
    }
  },

  /**
   * Check all apps and lock any whose timers have expired
   * This should be called periodically (e.g., every second)
   */
  checkAndUpdateTimers: async (now: number = Date.now()) => {
    let hasChanges = false;
    let nextApps: ProtectedApp[] = [];

    set((state) => {
      nextApps = state.apps.map((app) => {
        // If app has an unlock timer and it's expired
        if (app.unlockUntil && app.unlockUntil <= now) {
          hasChanges = true;
          return { ...app, unlockUntil: null };
        }
        return app;
      });
      return hasChanges ? { apps: nextApps } : state;
    });

    if (hasChanges) {
      await persistAndSync(nextApps);
    }
  },

  /**
   * Find an app by its package name
   * (Used when detecting app launches)
   */
  getAppByPackageName: (packageName: string) => {
    const target = normalizePackageName(packageName);
    return get().apps.find(
      (app) => normalizePackageName(app.packageName) === target
    );
  },
}));
