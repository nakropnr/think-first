import { requireOptionalNativeModule } from 'expo';

export interface NativeAppLockPermissions {
  usageStatsGranted: boolean;
  overlayPermissionGranted: boolean;
  canDetectApps: boolean;
  isNativeSupported: boolean;
}

export interface NativeInstalledApp {
  name: string;
  packageName: string;
}

export interface ThinkFirstLockNativeModule {
  checkPermissions(): Promise<NativeAppLockPermissions>;
  isMonitoringActive(): boolean;
  startMonitoring?(): Promise<boolean>;
  stopMonitoring?(): Promise<boolean>;
  syncProtectedApps(rulesJson: string): Promise<boolean>;
  syncSchedule?(scheduleJson: string): Promise<boolean>;
  getInstalledApps(): Promise<NativeInstalledApp[]>;
  openUsageAccessSettings(): Promise<boolean>;
  openOverlaySettings(): Promise<boolean>;
  launchApp(packageName: string): Promise<boolean>;
  goToHome(): Promise<boolean>;
}

let cachedModule: ThinkFirstLockNativeModule | null | undefined;

export function getThinkFirstLockNativeModule(): ThinkFirstLockNativeModule | null {
  if (cachedModule !== undefined) {
    return cachedModule;
  }

  try {
    cachedModule = requireOptionalNativeModule<ThinkFirstLockNativeModule>('ThinkFirstLock');
  } catch {
    cachedModule = null;
  }

  return cachedModule;
}
