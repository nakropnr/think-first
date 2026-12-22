/**
 * App Lock Service (Milestone 5 — Native Android Bridge + Safe Fallback)
 *
 * Bridges Think First's JS state to the local `think-first-lock` Expo Module
 * on Android dev/production builds (UsageStatsManager + Foreground Service +
 * Display Over Other Apps, with zero AccessibilityService usage so banking
 * and finance apps stay unaffected).
 *
 * Preserves safe no-op fallbacks on Web, iOS, and Expo Go so the manual
 * "▶️ Test Lock" flow keeps working everywhere.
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

const FALLBACK_PERMISSIONS: AppLockPermissions = {
  usageStatsGranted: false,
  overlayPermissionGranted: false,
  batteryOptimizationIgnored: false,
  isMonitoringActive: false,
  canDetectApps: false,
  isNativeSupported: false,
};

// Optional test override (undefined = use real platform/native resolution)
let testNativeModuleOverride: ThinkFirstLockNativeModule | null | undefined =
  undefined;

/**
 * Unit-test hook to inject or clear a mock native module.
 */
export function __setNativeModuleForTesting(
  mockModule: ThinkFirstLockNativeModule | null | undefined
): void {
  testNativeModuleOverride = mockModule;
}

function getNativeModule(): ThinkFirstLockNativeModule | null {
  if (testNativeModuleOverride !== undefined) {
    return testNativeModuleOverride;
  }
  if (Platform.OS !== 'android') {
    return null;
  }
  return getThinkFirstLockNativeModule();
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
 * True only when running inside a native Android build with the
 * `think-first-lock` Expo Module linked.
 */
export function isNativeModuleAvailable(): boolean {
  return getNativeModule() !== null;
}

/**
 * Query Android Usage Access, Overlay, Battery Optimization, and monitor service status.
 * Always resolves safely to all-false on Web, iOS, and Expo Go.
 */
export async function checkPermissions(): Promise<AppLockPermissions> {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return { ...FALLBACK_PERMISSIONS };
  }

  try {
    const result = await nativeModule.checkPermissions();
    const monitoring =
      typeof result.isMonitoringActive === 'boolean'
        ? result.isMonitoringActive
        : isMonitoringActive();

    return {
      usageStatsGranted: Boolean(result.usageStatsGranted),
      overlayPermissionGranted: Boolean(result.overlayPermissionGranted),
      batteryOptimizationIgnored: Boolean(result.batteryOptimizationIgnored),
      isMonitoringActive: monitoring,
      canDetectApps: Boolean(result.canDetectApps),
      isNativeSupported: Boolean(result.isNativeSupported),
    };
  } catch (error) {
    console.warn('[AppLockService] checkPermissions failed:', error);
    return { ...FALLBACK_PERMISSIONS, isNativeSupported: true };
  }
}

/**
 * Synchronously check whether the Android foreground monitor service is active.
 */
export function isMonitoringActive(): boolean {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return false;
  }

  try {
    return Boolean(nativeModule.isMonitoringActive());
  } catch {
    return false;
  }
}

/**
 * Request runtime POST_NOTIFICATIONS permission on Android 13+ (API 33+)
 * so the quiet foreground-service protection status notification appears cleanly.
 * Safe no-op returning true on Android < 13, iOS, and Web.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const apiLevel = typeof Platform.Version === 'number'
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
    console.warn('[AppLockService] requestNotificationPermission failed:', error);
    return false;
  }
}

/**
 * Explicitly start the Android foreground monitor service (when permissions are granted).
 */
export async function startMonitoring(): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule || typeof nativeModule.startMonitoring !== 'function') {
    return false;
  }

  try {
    return await nativeModule.startMonitoring();
  } catch (error) {
    console.warn('[AppLockService] startMonitoring failed:', error);
    return false;
  }
}

/**
 * Stop the Android foreground monitor service.
 */
export async function stopMonitoring(): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule || typeof nativeModule.stopMonitoring !== 'function') {
    return false;
  }

  try {
    return await nativeModule.stopMonitoring();
  } catch (error) {
    console.warn('[AppLockService] stopMonitoring failed:', error);
    return false;
  }
}

/**
 * Sync protected package rules into Android SharedPreferences so
 * ThinkFirstMonitorService evaluates lock state natively even when JS sleeps.
 */
export async function syncProtectedApps(apps: ProtectedApp[]): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return false;
  }

  try {
    return await nativeModule.syncProtectedApps(serializeLockRules(apps));
  } catch (error) {
    console.warn('[AppLockService] syncProtectedApps failed:', error);
    return false;
  }
}

/**
 * Sync protection schedule window to Android SharedPreferences so
 * ThinkFirstMonitorService enforces quiet/focus hours natively.
 */
export async function syncProtectionSchedule(
  schedule: ProtectionSchedule
): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule || typeof nativeModule.syncSchedule !== 'function') {
    return false;
  }

  try {
    return await nativeModule.syncSchedule(serializeSchedule(schedule));
  } catch (error) {
    console.warn('[AppLockService] syncProtectionSchedule failed:', error);
    return false;
  }
}

/**
 * Enumerate user-launchable installed apps on Android via `<queries>`
 * launcher intent (without QUERY_ALL_PACKAGES). Returns [] on Web/Expo Go.
 */
export async function getInstalledApps(): Promise<InstalledApp[]> {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return [];
  }

  try {
    const apps = await nativeModule.getInstalledApps();
    if (!Array.isArray(apps)) return [];
    return apps
      .filter(
        (item): item is InstalledApp =>
          typeof item?.name === 'string' && typeof item?.packageName === 'string'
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
    console.warn('[AppLockService] getInstalledApps failed:', error);
    return [];
  }
}

/**
 * Open Android's Usage Access Settings screen so the user can grant
 * PACKAGE_USAGE_STATS to Think First.
 */
export async function openUsageAccessSettings(): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return false;
  }

  try {
    return await nativeModule.openUsageAccessSettings();
  } catch (error) {
    console.warn('[AppLockService] openUsageAccessSettings failed:', error);
    return false;
  }
}

/**
 * Open Android's "Display over other apps" settings screen for Think First.
 */
export async function openOverlaySettings(): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return false;
  }

  try {
    return await nativeModule.openOverlaySettings();
  } catch (error) {
    console.warn('[AppLockService] openOverlaySettings failed:', error);
    return false;
  }
}

/**
 * Open Android's Battery Optimization settings so users on Samsung/Xiaomi/OPPO
 * can set Think First to Unrestricted battery usage.
 */
export async function openBatteryOptimizationSettings(): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (
    !nativeModule ||
    typeof nativeModule.openBatteryOptimizationSettings !== 'function'
  ) {
    return false;
  }

  try {
    return await nativeModule.openBatteryOptimizationSettings();
  } catch (error) {
    console.warn('[AppLockService] openBatteryOptimizationSettings failed:', error);
    return false;
  }
}

/**
 * Launch a target Android app after a successful math challenge unlock.
 */
export async function launchApp(packageName: string): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule || !packageName.trim()) {
    return false;
  }

  try {
    return await nativeModule.launchApp(packageName.trim());
  } catch (error) {
    console.warn('[AppLockService] launchApp failed:', error);
    return false;
  }
}

/**
 * Send the user to the Android Home launcher when abandoning a locked app
 * or entering cooldown in native interception mode.
 */
export async function goToHome(): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return false;
  }

  try {
    return await nativeModule.goToHome();
  } catch (error) {
    console.warn('[AppLockService] goToHome failed:', error);
    return false;
  }
}

export const AppLockService = {
  isNativeModuleAvailable,
  checkPermissions,
  isMonitoringActive,
  requestNotificationPermission,
  startMonitoring,
  stopMonitoring,
  syncProtectedApps,
  syncProtectionSchedule,
  getInstalledApps,
  openUsageAccessSettings,
  openOverlaySettings,
  openBatteryOptimizationSettings,
  launchApp,
  goToHome,
};
