import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  __setNativeModuleForTesting,
  checkPermissions,
  getInstalledApps,
  goToHome,
  isMonitoringActive,
  isNativeModuleAvailable,
  launchApp,
  openAccessibilitySettings,
  serializeLockRules,
  syncProtectedApps,
} from '@/src/services/app-lock.service';
import { StorageService } from '@/src/services/storage.service';
import { useAppsStore } from '@/src/stores/apps.store';
import type { ThinkFirstLockNativeModule } from '@/modules/think-first-lock';

test('AppLockService returns safe fallbacks when native module is unavailable (Web/Expo Go)', async () => {
  __setNativeModuleForTesting(null);

  assert.equal(isNativeModuleAvailable(), false);
  assert.equal(isMonitoringActive(), false);
  assert.deepEqual(await checkPermissions(), {
    accessibilityEnabled: false,
    overlayPermissionGranted: false,
    canDetectApps: false,
    isNativeSupported: false,
  });
  assert.deepEqual(await getInstalledApps(), []);
  assert.equal(await syncProtectedApps([]), false);
  assert.equal(await openAccessibilitySettings(), false);
  assert.equal(await launchApp('com.instagram.android'), false);
  assert.equal(await goToHome(), false);

  __setNativeModuleForTesting(undefined);
});

test('serializeLockRules normalizes package names and preserves lock state', () => {
  const json = serializeLockRules([
    {
      id: 'app_1',
      name: 'Instagram',
      packageName: '  COM.Instagram.Android ',
      icon: '📷',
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
  assert.deepEqual(parsed['com.instagram.android'], {
    appId: 'app_1',
    isProtected: true,
    unlockUntil: 1700000000000,
  });
});

test('AppLockService delegates to native module and syncs rules from useAppsStore', async () => {
  const syncedPayloads: string[] = [];
  const launchedPackages: string[] = [];
  let wentHomeCount = 0;

  const mockNative: ThinkFirstLockNativeModule = {
    checkPermissions: async () => ({
      accessibilityEnabled: true,
      overlayPermissionGranted: false,
      canDetectApps: true,
      isNativeSupported: true,
    }),
    isMonitoringActive: () => true,
    syncProtectedApps: async (rulesJson: string) => {
      syncedPayloads.push(rulesJson);
      return true;
    },
    getInstalledApps: async () => [
      { name: 'YouTube', packageName: 'com.google.android.youtube' },
    ],
    openAccessibilitySettings: async () => true,
    openOverlaySettings: async () => true,
    launchApp: async (pkg: string) => {
      launchedPackages.push(pkg);
      return true;
    },
    goToHome: async () => {
      wentHomeCount += 1;
      return true;
    },
  };

  __setNativeModuleForTesting(mockNative);

  try {
    await StorageService.clearAllData();
    await useAppsStore.getState().loadApps();

    assert.equal(isNativeModuleAvailable(), true);
    assert.equal(isMonitoringActive(), true);
    assert.deepEqual(await checkPermissions(), {
      accessibilityEnabled: true,
      overlayPermissionGranted: false,
      canDetectApps: true,
      isNativeSupported: true,
    });
    assert.deepEqual(await getInstalledApps(), [
      { name: 'YouTube', packageName: 'com.google.android.youtube' },
    ]);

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
    __setNativeModuleForTesting(undefined);
  }
});

test('withThinkFirstLock Config Plugin injects <queries> launcher intent and singleTask idempotently', async () => {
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

  const queries = result.modResults.manifest.queries;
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
    result.modResults.manifest.application[0].activity[0].$['android:launchMode'],
    'singleTask'
  );
});
