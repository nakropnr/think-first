import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  createAndroidNativeLockAdapter,
  goToHome,
  isNativeModuleAvailable,
  launchApp,
  noopNativeLockAdapter,
  requestNotificationPermission,
  resetNativeLockAdapter,
  serializeLockRules,
  serializeSchedule,
  setNativeLockAdapter,
  syncProtectedApps,
  syncProtectionSchedule,
} from '@/src/services/app-lock.service';
import {
  deriveProtectionStatus,
  useProtectionStore,
} from '@/src/stores/protection.store';
import { StorageService } from '@/src/services/storage.service';
import { useAppsStore } from '@/src/stores/apps.store';
import type { ThinkFirstLockNativeModule } from '@/modules/think-first-lock';

test('Native Protection falls back cleanly when using noop adapter (Web/Expo Go)', async () => {
  setNativeLockAdapter(noopNativeLockAdapter);
  useProtectionStore.getState().reset();

  try {
    assert.equal(isNativeModuleAvailable(), false);
    const perms = await useProtectionStore.getState().refreshStatus();
    assert.deepEqual(perms, {
      usageStatsGranted: false,
      overlayPermissionGranted: false,
      batteryOptimizationIgnored: false,
      isMonitoringActive: false,
      canDetectApps: false,
      isNativeSupported: false,
    });
    assert.equal(deriveProtectionStatus(perms, 3), 'unsupported');
    assert.deepEqual(useProtectionStore.getState().installedApps, []);
    assert.equal(await requestNotificationPermission(), true);
    assert.equal(await useProtectionStore.getState().openSetupSettings('usage'), false);
    assert.equal(await syncProtectedApps([]), false);
    assert.equal(
      await syncProtectionSchedule({ enabled: true, startMinutes: 540, endMinutes: 1020 }),
      false
    );
    assert.equal(await launchApp('com.instagram.android'), false);
    assert.equal(await goToHome(), false);
  } finally {
    resetNativeLockAdapter();
    useProtectionStore.getState().reset();
  }
});

test('deriveProtectionStatus maps all 5 protection states deterministically', () => {
  const base = {
    usageStatsGranted: true,
    overlayPermissionGranted: true,
    batteryOptimizationIgnored: true,
    isMonitoringActive: true,
    canDetectApps: true,
    isNativeSupported: true,
  };

  assert.equal(deriveProtectionStatus({ ...base, isNativeSupported: false }, 2), 'unsupported');
  assert.equal(deriveProtectionStatus({ ...base, canDetectApps: false }, 2), 'setup_required');
  assert.equal(deriveProtectionStatus(base, 0), 'needs_app');
  assert.equal(deriveProtectionStatus({ ...base, isMonitoringActive: false }, 2), 'paused');
  assert.equal(deriveProtectionStatus(base, 2), 'active');
});

test('serializeLockRules and serializeSchedule normalize contracts for Kotlin LockRuleStore', () => {
  const json = serializeLockRules([
    {
      id: 'app_1',
      name: 'Instagram',
      packageName: '  COM.Instagram.Android ',
      icon: 'data:image/png;base64,iVBORw0KGgo=',
      isProtected: true,
      unlockUntil: 1700000000000,
      blockedCount: 2,
    },
    {
      id: 'app_2',
      name: 'Blank Pkg',
      packageName: '   ',
      icon: '📱',
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    },
  ]);

  const parsed = JSON.parse(json) as Record<
    string,
    { appId: string; isProtected: boolean; unlockUntil: number | null }
  >;

  assert.deepEqual(Object.keys(parsed), ['com.instagram.android']);
  // Base64 icon must NOT be serialized into native SharedPreferences rules
  assert.deepEqual(parsed['com.instagram.android'], {
    appId: 'app_1',
    isProtected: true,
    unlockUntil: 1700000000000,
  });

  const scheduleJson = serializeSchedule({
    enabled: true,
    startMinutes: 540.9,
    endMinutes: 1020.2,
  });
  assert.deepEqual(JSON.parse(scheduleJson), {
    enabled: true,
    startMinutes: 540,
    endMinutes: 1020,
  });
});

test('useProtectionStore reconciles monitoring explicitly, caches installedApps across foreground returns, and syncs app rules', async () => {
  const syncedPayloads: string[] = [];
  const syncedSchedules: string[] = [];
  const launchedPackages: string[] = [];
  const openedTargets: string[] = [];
  let wentHomeCount = 0;
  let installedAppsCalls = 0;
  let reconcileCalls = 0;
  let monitoring = false;

  const mockNative: ThinkFirstLockNativeModule = {
    checkPermissions: async () => ({
      usageStatsGranted: true,
      overlayPermissionGranted: true,
      batteryOptimizationIgnored: false,
      isMonitoringActive: monitoring,
      canDetectApps: true,
      isNativeSupported: true,
    }),
    reconcileMonitoring: async () => {
      reconcileCalls += 1;
      monitoring = true;
      return true;
    },
    isMonitoringActive: () => monitoring,
    startMonitoring: async () => {
      monitoring = true;
      return true;
    },
    stopMonitoring: async () => {
      monitoring = false;
      return true;
    },
    syncProtectedApps: async (rulesJson: string) => {
      syncedPayloads.push(rulesJson);
      return true;
    },
    syncSchedule: async (scheduleJson: string) => {
      syncedSchedules.push(scheduleJson);
      return true;
    },
    getInstalledApps: async () => {
      installedAppsCalls += 1;
      return [
        {
          name: 'YouTube',
          packageName: 'com.google.android.youtube',
          icon: 'data:image/png;base64,abc123',
        },
        {
          name: 'No Icon App',
          packageName: 'com.example.noicon',
          icon: '',
        },
      ];
    },
    openUsageAccessSettings: async () => {
      openedTargets.push('usage');
      return true;
    },
    openOverlaySettings: async () => {
      openedTargets.push('overlay');
      return true;
    },
    openBatteryOptimizationSettings: async () => {
      openedTargets.push('battery');
      return true;
    },
    launchApp: async (pkg: string) => {
      launchedPackages.push(pkg);
      return true;
    },
    goToHome: async () => {
      wentHomeCount += 1;
      return true;
    },
  };

  setNativeLockAdapter(createAndroidNativeLockAdapter(mockNative));
  useProtectionStore.getState().reset();

  try {
    await StorageService.clearAllData();
    await useAppsStore.getState().loadApps();

    assert.equal(isNativeModuleAvailable(), true);

    // First refresh reconciles monitoring explicitly and populates installedApps cache once
    const p1 = await useProtectionStore.getState().refreshStatus();
    assert.equal(reconcileCalls, 1);
    assert.equal(p1.isMonitoringActive, true);
    assert.equal(installedAppsCalls, 1);
    assert.deepEqual(useProtectionStore.getState().installedApps, [
      {
        name: 'YouTube',
        packageName: 'com.google.android.youtube',
        icon: 'data:image/png;base64,abc123',
      },
      {
        name: 'No Icon App',
        packageName: 'com.example.noicon',
        icon: null,
      },
    ]);

    // Subsequent foreground refreshes must NOT re-query/re-encode installed app icons
    await useProtectionStore.getState().refreshStatus();
    await useProtectionStore.getState().refreshStatus();
    assert.equal(installedAppsCalls, 1);

    // Explicit manual refresh re-queries installed apps
    await useProtectionStore.getState().refreshInstalledApps();
    assert.equal(installedAppsCalls, 2);

    // Setup settings routing through the adapter seam
    assert.equal(await useProtectionStore.getState().openSetupSettings('usage'), true);
    assert.equal(await useProtectionStore.getState().openSetupSettings('overlay'), true);
    assert.equal(await useProtectionStore.getState().openSetupSettings('battery'), true);
    assert.deepEqual(openedTargets, ['usage', 'overlay', 'battery']);

    // Restarting monitoring updates shared store state
    monitoring = false;
    const restarted = await useProtectionStore.getState().restartMonitoring();
    assert.equal(restarted.isMonitoringActive, true);
    assert.equal(useProtectionStore.getState().permissions.isMonitoringActive, true);

    assert.equal(
      await syncProtectionSchedule({ enabled: true, startMinutes: 540, endMinutes: 1020 }),
      true
    );
    assert.equal(syncedSchedules.length, 1);

    // Adding and unlocking an app must sync updated unlockUntil to native store
    await useAppsStore.getState().addApp({
      id: 'app_yt',
      name: 'YouTube',
      packageName: 'com.google.android.youtube',
      icon: '▶️',
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    });
    await useAppsStore.getState().unlockApp('app_yt', 10);

    const lastSynced = JSON.parse(
      syncedPayloads[syncedPayloads.length - 1]
    ) as Record<string, { appId: string; isProtected: boolean; unlockUntil: number | null }>;
    assert.equal(lastSynced['com.google.android.youtube'].appId, 'app_yt');
    assert.equal(lastSynced['com.google.android.youtube'].isProtected, true);
    assert.ok(
      lastSynced['com.google.android.youtube'].unlockUntil !== null &&
        lastSynced['com.google.android.youtube'].unlockUntil > Date.now()
    );

    assert.equal(await launchApp('com.google.android.youtube'), true);
    assert.deepEqual(launchedPackages, ['com.google.android.youtube']);

    assert.equal(await goToHome(), true);
    assert.equal(wentHomeCount, 1);
  } finally {
    resetNativeLockAdapter();
    useProtectionStore.getState().reset();
  }
});

test('withThinkFirstLock Config Plugin injects UsageStats permissions, <queries>, and singleTask idempotently', async () => {
  const require = createRequire(import.meta.url);
  const withThinkFirstLock = require('../../plugins/withThinkFirstLock.js');

  const baseConfig = {
    name: 'Think First',
    slug: 'think-first',
  };

  // Run plugin twice to ensure idempotency
  const once = withThinkFirstLock(baseConfig);
  const twice = withThinkFirstLock(once);

  const mockManifest = {
    manifest: {
      $: {},
      'uses-permission': [],
      queries: [],
      application: [
        {
          activity: [
            {
              $: {
                'android:name': '.MainActivity',
                'android:launchMode': 'standard',
              },
            },
          ],
        },
      ],
    },
  };

  // Execute the AndroidManifest mod pipeline
  const mod = twice.mods.android.manifest;
  const result = await mod({ modResults: mockManifest });

  const manifest = result.modResults.manifest;
  assert.equal(manifest.$['xmlns:tools'], 'http://schemas.android.com/tools');

  const permNames = manifest['uses-permission'].map((p: any) => p.$['android:name']);
  assert.deepEqual(permNames, [
    'android.permission.PACKAGE_USAGE_STATS',
    'android.permission.SYSTEM_ALERT_WINDOW',
    'android.permission.FOREGROUND_SERVICE',
    'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.RECEIVE_BOOT_COMPLETED',
  ]);
  assert.equal(
    manifest['uses-permission'][0].$['tools:ignore'],
    'ProtectedPermissions'
  );

  const queries = manifest.queries;
  assert.equal(queries.length, 1);
  assert.equal(queries[0].intent.length, 1);
  assert.equal(
    queries[0].intent[0].action[0].$['android:name'],
    'android.intent.action.MAIN'
  );
  assert.equal(
    queries[0].intent[0].category[0].$['android:name'],
    'android.intent.category.LAUNCHER'
  );
  assert.equal(
    manifest.application[0].activity[0].$['android:launchMode'],
    'singleTask'
  );
});

test('think-first-lock AndroidManifest uses UsageStats + Foreground Service without AccessibilityService', () => {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const manifestPath = path.resolve(
    currentDir,
    '../../modules/think-first-lock/android/src/main/AndroidManifest.xml'
  );
  const manifestXml = fs.readFileSync(manifestPath, 'utf8');

  // Required UsageStats + Overlay + Android 14+ specialUse FGS entries
  assert.match(manifestXml, /android\.permission\.PACKAGE_USAGE_STATS/);
  assert.match(manifestXml, /android\.permission\.SYSTEM_ALERT_WINDOW/);
  assert.match(manifestXml, /android\.permission\.FOREGROUND_SERVICE/);
  assert.match(manifestXml, /android\.permission\.FOREGROUND_SERVICE_SPECIAL_USE/);
  assert.match(manifestXml, /ThinkFirstMonitorService/);
  assert.match(manifestXml, /android:foregroundServiceType="specialUse"/);
  assert.match(manifestXml, /PROPERTY_SPECIAL_USE_FGS_SUBTYPE/);
  assert.match(manifestXml, /BootReceiver/);

  // Regression guard: AccessibilityService must NOT be declared (banking-app safe)
  assert.doesNotMatch(manifestXml, /BIND_ACCESSIBILITY_SERVICE/);
  assert.doesNotMatch(manifestXml, /AccessibilityService/);
});
