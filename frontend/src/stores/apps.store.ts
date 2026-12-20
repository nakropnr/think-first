/**
 * Protected Apps Store using Zustand
 * 
 * This store manages the list of apps that are being protected,
 * including their lock/unlock status and timers.
 */

import { create } from 'zustand';
import { ProtectedApp } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';
import { resetSession } from '@/src/services/challenge.service';
import { syncProtectedApps } from '@/src/services/app-lock.service';

let writeQueue: Promise<void> = Promise.resolve();
function enqueueWrite(task: () => Promise<void>): Promise<void> {
  writeQueue = writeQueue.then(task, task);
  return writeQueue;
}

function persistAndSync(apps: ProtectedApp[]): Promise<void> {
  return enqueueWrite(async () => {
    await StorageService.setProtectedApps(apps);
    await syncProtectedApps(apps);
  });
}

function normalizePackageName(packageName: string): string {
  return packageName.trim().toLowerCase();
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
  checkAndUpdateTimers: () => Promise<void>; // Check if any timers expired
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
      resetSession(appId),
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
    await enqueueWrite(() => StorageService.setProtectedApps(nextApps));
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
      await enqueueWrite(() => StorageService.setProtectedApps(nextApps));
    }
  },

  /**
   * Check all apps and lock any whose timers have expired
   * This should be called periodically (e.g., every second)
   */
  checkAndUpdateTimers: async () => {
    const now = Date.now();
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
