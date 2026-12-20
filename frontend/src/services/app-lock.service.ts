/**
 * App Lock Service (Milestone 5 — Native Android Bridge + Safe Fallback)
 *
 * Bridges Think First's JS state to the local `think-first-lock` Expo Module
 * on Android dev/production builds while preserving safe no-op fallbacks on
 * Web, iOS, and Expo Go so the manual "▶️ Test Lock" flow keeps working.
 */

import { Platform } from 'react-native';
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
  accessibilityEnabled: false,
  overlayPermissionGranted: false,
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
 * Query Android AccessibilityService and overlay permission status.
 * Always resolves safely to all-false on Web, iOS, and Expo Go.
 */
export async function checkPermissions(): Promise<AppLockPermissions> {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return { ...FALLBACK_PERMISSIONS };
  }

  try {
    const result = await nativeModule.checkPermissions();
    return {
      accessibilityEnabled: Boolean(result.accessibilityEnabled),
      overlayPermissionGranted: Boolean(result.overlayPermissionGranted),
      canDetectApps: Boolean(result.canDetectApps),
      isNativeSupported: Boolean(result.isNativeSupported),
    };
  } catch (error) {
    console.warn('[AppLockService] checkPermissions failed:', error);
    return { ...FALLBACK_PERMISSIONS, isNativeSupported: true };
  }
}

/**
 * Synchronously check whether the Android AccessibilityService is active.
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
 * Sync protected package rules into Android SharedPreferences so
 * AccessibilityService evaluates lock state natively even when JS sleeps.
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
 * AccessibilityService enforces quiet/focus hours natively.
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
      }));
  } catch (error) {
    console.warn('[AppLockService] getInstalledApps failed:', error);
    return [];
  }
}

/**
 * Open Android's Accessibility Settings screen.
 * Callers must display the prominent disclosure modal first.
 */
export async function openAccessibilitySettings(): Promise<boolean> {
  const nativeModule = getNativeModule();
  if (!nativeModule) {
    return false;
  }

  try {
    return await nativeModule.openAccessibilitySettings();
  } catch (error) {
    console.warn('[AppLockService] openAccessibilitySettings failed:', error);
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
  syncProtectedApps,
  syncProtectionSchedule,
  getInstalledApps,
  openAccessibilitySettings,
  openOverlaySettings,
  launchApp,
  goToHome,
};
