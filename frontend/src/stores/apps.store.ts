/**
 * Protected Apps Store using Zustand
 * 
 * This store manages the list of apps that are being protected,
 * including their lock/unlock status and timers.
 */

import { create } from 'zustand';
import { ProtectedApp } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';

interface AppsState {
  // List of protected apps
  apps: ProtectedApp[];
  
  // Loading state (when fetching installed apps)
  isLoading: boolean;
  
  // Actions
  loadApps: () => Promise<void>;
  addApp: (app: ProtectedApp) => Promise<void>;
  removeApp: (appId: string) => Promise<void>;
  toggleProtection: (appId: string) => Promise<void>;
  unlockApp: (appId: string, durationMinutes: number) => Promise<void>;
  lockApp: (appId: string) => Promise<void>;
  incrementBlockCount: (appId: string) => Promise<void>;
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
  },

  /**
   * Add a new app to protection
   */
  addApp: async (app: ProtectedApp) => {
    const currentApps = get().apps;
    
    // Check if app already exists
    const exists = currentApps.some((a) => a.id === app.id);
    if (exists) {
      return; // Don't add duplicates
    }

    const newApps = [...currentApps, app];
    await StorageService.setProtectedApps(newApps);
    set({ apps: newApps });
  },

  /**
   * Remove an app from protection
   */
  removeApp: async (appId: string) => {
    const currentApps = get().apps;
    const newApps = currentApps.filter((app) => app.id !== appId);
    await StorageService.setProtectedApps(newApps);
    set({ apps: newApps });
  },

  /**
   * Toggle protection on/off for an app
   */
  toggleProtection: async (appId: string) => {
    const currentApps = get().apps;
    const newApps = currentApps.map((app) =>
      app.id === appId
        ? { ...app, isProtected: !app.isProtected }
        : app
    );
    await StorageService.setProtectedApps(newApps);
    set({ apps: newApps });
  },

  /**
   * Unlock an app for a specific duration
   * 
   * @param appId - ID of the app to unlock
   * @param durationMinutes - How long to keep it unlocked
   */
  unlockApp: async (appId: string, durationMinutes: number) => {
    const currentApps = get().apps;
    const now = Date.now();
    const unlockUntil = now + durationMinutes * 60 * 1000; // Convert to milliseconds

    const newApps = currentApps.map((app) =>
      app.id === appId
        ? { ...app, unlockUntil }
        : app
    );
    await StorageService.setProtectedApps(newApps);
    set({ apps: newApps });
  },

  /**
   * Lock an app immediately
   */
  lockApp: async (appId: string) => {
    const currentApps = get().apps;
    const newApps = currentApps.map((app) =>
      app.id === appId
        ? { ...app, unlockUntil: null }
        : app
    );
    await StorageService.setProtectedApps(newApps);
    set({ apps: newApps });
  },

  /**
   * Increment the block count for an app
   * (Called when user is shown the lock screen)
   */
  incrementBlockCount: async (appId: string) => {
    const currentApps = get().apps;
    const newApps = currentApps.map((app) =>
      app.id === appId
        ? { ...app, blockedCount: app.blockedCount + 1 }
        : app
    );
    await StorageService.setProtectedApps(newApps);
    set({ apps: newApps });
  },

  /**
   * Check all apps and lock any whose timers have expired
   * This should be called periodically (e.g., every second)
   */
  checkAndUpdateTimers: async () => {
    const currentApps = get().apps;
    const now = Date.now();
    let hasChanges = false;

    const newApps = currentApps.map((app) => {
      // If app has an unlock timer and it's expired
      if (app.unlockUntil && app.unlockUntil <= now) {
        hasChanges = true;
        return { ...app, unlockUntil: null };
      }
      return app;
    });

    if (hasChanges) {
      await StorageService.setProtectedApps(newApps);
      set({ apps: newApps });
    }
  },

  /**
   * Find an app by its package name
   * (Used when detecting app launches)
   */
  getAppByPackageName: (packageName: string) => {
    const state = get();
    return state.apps.find((app) => app.packageName === packageName);
  },
}));
