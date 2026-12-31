/**
 * Native Protection Store (Deep Coordinator Module)
 *
 * Single source of truth for Android native protection state across all tabs:
 * - Reactive permission & monitor service status
 * - Derived Protection Status (`unsupported` | `setup_required` | `needs_app` | `paused` | `active`)
 * - Cached launchable installed-app catalog (loaded once; manually refreshable so
 *   foreground resumes never re-encode Base64 PNG icons)
 * - Explicit monitor reconciliation and settings navigation over `NativeLockAdapter`
 */

import { create } from 'zustand';
import { AppLockPermissions, InstalledApp } from '@/src/types';
import {
  FALLBACK_PERMISSIONS,
  getNativeLockAdapter,
  requestNotificationPermission,
  SetupSettingsTarget,
} from '@/src/services/app-lock.service';

export type ProtectionStatus =
  | 'unsupported'
  | 'setup_required'
  | 'needs_app'
  | 'paused'
  | 'active';

/**
 * Single canonical derivation of Native Protection status shared by Apps & Settings.
 */
export function deriveProtectionStatus(
  permissions: AppLockPermissions,
  protectedCount: number
): ProtectionStatus {
  if (!permissions.isNativeSupported) {
    return 'unsupported';
  }
  if (!permissions.canDetectApps) {
    return 'setup_required';
  }
  if (protectedCount === 0) {
    return 'needs_app';
  }
  if (!permissions.isMonitoringActive) {
    return 'paused';
  }
  return 'active';
}

export interface ProtectionState {
  permissions: AppLockPermissions;
  installedApps: InstalledApp[];
  installedAppsLoaded: boolean;
  isRefreshingApps: boolean;

  refreshStatus: () => Promise<AppLockPermissions>;
  refreshInstalledApps: () => Promise<InstalledApp[]>;
  openSetupSettings: (target: SetupSettingsTarget) => Promise<boolean>;
  restartMonitoring: () => Promise<AppLockPermissions>;
  reset: () => void;
}

export const useProtectionStore = create<ProtectionState>((set, get) => ({
  permissions: { ...FALLBACK_PERMISSIONS },
  installedApps: [],
  installedAppsLoaded: false,
  isRefreshingApps: false,

  /**
   * Read current permissions, explicitly reconcile the foreground monitor
   * service if permissions are ready, and lazily load installedApps once.
   */
  refreshStatus: async () => {
    const adapter = getNativeLockAdapter();
    let perms = await adapter.checkPermissions();

    if (perms.isNativeSupported && perms.canDetectApps && !perms.isMonitoringActive) {
      const reconciled = await adapter.reconcileMonitoring();
      if (reconciled) {
        perms = { ...perms, isMonitoringActive: true };
      }
    }

    set({ permissions: perms });

    if (perms.isNativeSupported && !get().installedAppsLoaded && !get().isRefreshingApps) {
      await get().refreshInstalledApps();
    }

    return perms;
  },

  /**
   * Explicitly query launchable Android apps (with icons) and update the cache.
   */
  refreshInstalledApps: async () => {
    const adapter = getNativeLockAdapter();
    if (!adapter.isAvailable) {
      set({ installedApps: [], installedAppsLoaded: true, isRefreshingApps: false });
      return [];
    }

    set({ isRefreshingApps: true });
    try {
      const apps = await adapter.getInstalledApps();
      set({
        installedApps: apps,
        installedAppsLoaded: true,
        isRefreshingApps: false,
      });
      return apps;
    } catch {
      set({ isRefreshingApps: false });
      return get().installedApps;
    }
  },

  /**
   * Request Android 13+ notification permission when opening core setup settings,
   * then navigate to the requested Android Settings screen.
   */
  openSetupSettings: async (target: SetupSettingsTarget) => {
    if (target === 'usage' || target === 'overlay') {
      void requestNotificationPermission();
    }
    return getNativeLockAdapter().openSettings(target);
  },

  /**
   * Explicitly restart/reconcile background monitoring and refresh status
   * across every subscribed tab.
   */
  restartMonitoring: async () => {
    await requestNotificationPermission();
    const adapter = getNativeLockAdapter();
    const started = await adapter.startMonitoring();
    let perms = await adapter.checkPermissions();
    if (started && perms.canDetectApps && !perms.isMonitoringActive) {
      perms = { ...perms, isMonitoringActive: true };
    }
    set({ permissions: perms });
    return perms;
  },

  reset: () => {
    set({
      permissions: { ...FALLBACK_PERMISSIONS },
      installedApps: [],
      installedAppsLoaded: false,
      isRefreshingApps: false,
    });
  },
}));
