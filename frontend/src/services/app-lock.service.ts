/**
 * Native Lock Adapter Seam (Milestone 5 — Ports & Adapters)
 *
 * Defines the explicit `NativeLockAdapter` seam satisfied by two real adapters:
 * 1. Android production adapter wrapping the local `think-first-lock` Expo Module
 *    (UsageStatsManager + specialUse Foreground Service + Display Over Other Apps).
 * 2. Web / Expo Go no-op adapter (and in-memory test adapters).
 */

import { PermissionsAndroid, Platform } from 'react-native';
import {
  getThinkFirstLockNativeModule,
  ThinkFirstLockNativeModule,
} from '@/modules/think-first-lock';
import {
  AppLockPermissions,
  InstalledApp,
  ProtectedApp,
  ProtectionSchedule,
} from '@/src/types';

export interface NativeLockRuleEntry {
  appId: string;
  isProtected: boolean;
  unlockUntil: number | null;
}

export type SetupSettingsTarget = 'usage' | 'overlay' | 'battery';

export interface NativeLockAdapter {
  readonly isAvailable: boolean;
  checkPermissions(): Promise<AppLockPermissions>;
  reconcileMonitoring(): Promise<boolean>;
  isMonitoringActive(): boolean;
  startMonitoring(): Promise<boolean>;
  stopMonitoring(): Promise<boolean>;
  syncProtectedApps(rulesJson: string): Promise<boolean>;
  syncSchedule(scheduleJson: string): Promise<boolean>;
  getInstalledApps(): Promise<InstalledApp[]>;
  openSettings(target: SetupSettingsTarget): Promise<boolean>;
  launchApp(packageName: string): Promise<boolean>;
  goToHome(): Promise<boolean>;
}

export const FALLBACK_PERMISSIONS: AppLockPermissions = {
  usageStatsGranted: false,
  overlayPermissionGranted: false,
  batteryOptimizationIgnored: false,
  isMonitoringActive: false,
  canDetectApps: false,
  isNativeSupported: false,
};

/**
 * Safe Web / iOS / Expo Go adapter.
 */
export const noopNativeLockAdapter: NativeLockAdapter = {
  isAvailable: false,
  checkPermissions: async () => ({ ...FALLBACK_PERMISSIONS }),
  reconcileMonitoring: async () => false,
  isMonitoringActive: () => false,
  startMonitoring: async () => false,
  stopMonitoring: async () => false,
  syncProtectedApps: async () => false,
  syncSchedule: async () => false,
  getInstalledApps: async () => [],
  openSettings: async () => false,
  launchApp: async () => false,
  goToHome: async () => false,
};

/**
 * Wrap the local Kotlin Expo Module behind the `NativeLockAdapter` seam.
 */
export function createAndroidNativeLockAdapter(
  nativeModule: ThinkFirstLockNativeModule
): NativeLockAdapter {
  return {
    isAvailable: true,

    async checkPermissions(): Promise<AppLockPermissions> {
      try {
        const result = await nativeModule.checkPermissions();
        const monitoring =
          typeof result.isMonitoringActive === 'boolean'
            ? result.isMonitoringActive
            : Boolean(nativeModule.isMonitoringActive());

        return {
          usageStatsGranted: Boolean(result.usageStatsGranted),
          overlayPermissionGranted: Boolean(result.overlayPermissionGranted),
          batteryOptimizationIgnored: Boolean(result.batteryOptimizationIgnored),
          isMonitoringActive: monitoring,
          canDetectApps: Boolean(result.canDetectApps),
          isNativeSupported: Boolean(result.isNativeSupported),
        };
      } catch (error) {
        console.warn('[NativeLockAdapter] checkPermissions failed:', error);
        return { ...FALLBACK_PERMISSIONS, isNativeSupported: true };
      }
    },

    async reconcileMonitoring(): Promise<boolean> {
      try {
        if (typeof nativeModule.reconcileMonitoring === 'function') {
          return Boolean(await nativeModule.reconcileMonitoring());
        }
        if (typeof nativeModule.startMonitoring === 'function') {
          return Boolean(await nativeModule.startMonitoring());
        }
        return false;
      } catch (error) {
        console.warn('[NativeLockAdapter] reconcileMonitoring failed:', error);
        return false;
      }
    },

    isMonitoringActive(): boolean {
      try {
        return Boolean(nativeModule.isMonitoringActive());
      } catch {
        return false;
      }
    },

    async startMonitoring(): Promise<boolean> {
      if (typeof nativeModule.startMonitoring !== 'function') return false;
      try {
        return Boolean(await nativeModule.startMonitoring());
      } catch (error) {
        console.warn('[NativeLockAdapter] startMonitoring failed:', error);
        return false;
      }
    },

    async stopMonitoring(): Promise<boolean> {
      if (typeof nativeModule.stopMonitoring !== 'function') return false;
      try {
        return Boolean(await nativeModule.stopMonitoring());
      } catch (error) {
        console.warn('[NativeLockAdapter] stopMonitoring failed:', error);
        return false;
      }
    },

    async syncProtectedApps(rulesJson: string): Promise<boolean> {
      try {
        return Boolean(await nativeModule.syncProtectedApps(rulesJson));
      } catch (error) {
        console.warn('[NativeLockAdapter] syncProtectedApps failed:', error);
        return false;
      }
    },

    async syncSchedule(scheduleJson: string): Promise<boolean> {
      if (typeof nativeModule.syncSchedule !== 'function') return false;
      try {
        return Boolean(await nativeModule.syncSchedule(scheduleJson));
      } catch (error) {
        console.warn('[NativeLockAdapter] syncSchedule failed:', error);
        return false;
      }
    },

    async getInstalledApps(): Promise<InstalledApp[]> {
      try {
        const apps = await nativeModule.getInstalledApps();
        if (!Array.isArray(apps)) return [];
        return apps
          .filter(
            (item): item is InstalledApp =>
              typeof item?.name === 'string' &&
              typeof item?.packageName === 'string'
          )
          .map((item) => ({
            name: item.name.trim() || item.packageName,
            packageName: item.packageName.trim(),
            icon:
              typeof item.icon === 'string' && item.icon.trim().length > 0
                ? item.icon.trim()
                : null,
          }));
      } catch (error) {
        console.warn('[NativeLockAdapter] getInstalledApps failed:', error);
        return [];
      }
    },

    async openSettings(target: SetupSettingsTarget): Promise<boolean> {
      try {
        switch (target) {
          case 'usage':
            return Boolean(await nativeModule.openUsageAccessSettings());
          case 'overlay':
            return Boolean(await nativeModule.openOverlaySettings());
          case 'battery':
            if (typeof nativeModule.openBatteryOptimizationSettings !== 'function') {
              return false;
            }
            return Boolean(await nativeModule.openBatteryOptimizationSettings());
        }
      } catch (error) {
        console.warn(`[NativeLockAdapter] openSettings(${target}) failed:`, error);
        return false;
      }
    },

    async launchApp(packageName: string): Promise<boolean> {
      const cleaned = packageName.trim();
      if (!cleaned) return false;
      try {
        return Boolean(await nativeModule.launchApp(cleaned));
      } catch (error) {
        console.warn('[NativeLockAdapter] launchApp failed:', error);
        return false;
      }
    },

    async goToHome(): Promise<boolean> {
      try {
        return Boolean(await nativeModule.goToHome());
      } catch (error) {
        console.warn('[NativeLockAdapter] goToHome failed:', error);
        return false;
      }
    },
  };
}

let configuredAdapter: NativeLockAdapter | null = null;
let cachedDefaultAdapter: NativeLockAdapter | null = null;

/**
 * Inject an explicit adapter at the seam (used by tests or custom runtimes).
 */
export function setNativeLockAdapter(adapter: NativeLockAdapter): void {
  configuredAdapter = adapter;
}

/**
 * Restore default platform adapter resolution.
 */
export function resetNativeLockAdapter(): void {
  configuredAdapter = null;
}

/**
 * Resolve the active NativeLockAdapter for the current platform/runtime.
 */
export function getNativeLockAdapter(): NativeLockAdapter {
  if (configuredAdapter) {
    return configuredAdapter;
  }
  if (cachedDefaultAdapter) {
    return cachedDefaultAdapter;
  }
  if (Platform.OS === 'android') {
    const nativeModule = getThinkFirstLockNativeModule();
    if (nativeModule) {
      cachedDefaultAdapter = createAndroidNativeLockAdapter(nativeModule);
      return cachedDefaultAdapter;
    }
  }
  cachedDefaultAdapter = noopNativeLockAdapter;
  return cachedDefaultAdapter;
}

/**
 * Serialize protected apps into the SharedPreferences JSON contract read
 * synchronously by Kotlin's LockRuleStore.
 */
export function serializeLockRules(apps: ProtectedApp[]): string {
  const rules: Record<string, NativeLockRuleEntry> = {};

  for (const app of apps) {
    const normalizedPkg = app.packageName.trim().toLowerCase();
    if (!normalizedPkg) continue;

    rules[normalizedPkg] = {
      appId: app.id,
      isProtected: app.isProtected,
      unlockUntil: app.unlockUntil,
    };
  }

  return JSON.stringify(rules);
}

/**
 * Serialize ProtectionSchedule into the SharedPreferences JSON contract
 * evaluated synchronously by Kotlin's LockRuleStore.
 */
export function serializeSchedule(schedule: ProtectionSchedule): string {
  return JSON.stringify({
    enabled: Boolean(schedule.enabled),
    startMinutes: Math.floor(schedule.startMinutes),
    endMinutes: Math.floor(schedule.endMinutes),
  });
}

/**
 * Request runtime POST_NOTIFICATIONS permission on Android 13+ (API 33+)
 * so the quiet foreground-service protection status notification appears cleanly.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const apiLevel =
    typeof Platform.Version === 'number'
      ? Platform.Version
      : Number.parseInt(String(Platform.Version), 10);
  if (Number.isNaN(apiLevel) || apiLevel < 33) {
    return true;
  }

  try {
    const permission = 'android.permission.POST_NOTIFICATIONS' as const;
    if (typeof PermissionsAndroid?.check === 'function') {
      const alreadyGranted = await PermissionsAndroid.check(permission);
      if (alreadyGranted) return true;
    }
    if (typeof PermissionsAndroid?.request === 'function') {
      const result = await PermissionsAndroid.request(permission);
      return result === PermissionsAndroid.RESULTS.GRANTED;
    }
    return false;
  } catch (error) {
    console.warn('[NativeLockAdapter] requestNotificationPermission failed:', error);
    return false;
  }
}

export function isNativeModuleAvailable(): boolean {
  return getNativeLockAdapter().isAvailable;
}

export async function syncProtectedApps(apps: ProtectedApp[]): Promise<boolean> {
  return getNativeLockAdapter().syncProtectedApps(serializeLockRules(apps));
}

export async function syncProtectionSchedule(
  schedule: ProtectionSchedule
): Promise<boolean> {
  return getNativeLockAdapter().syncSchedule(serializeSchedule(schedule));
}

export async function launchApp(packageName: string): Promise<boolean> {
  return getNativeLockAdapter().launchApp(packageName);
}

export async function goToHome(): Promise<boolean> {
  return getNativeLockAdapter().goToHome();
}
