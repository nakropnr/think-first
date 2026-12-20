import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSession,
  recordFailedAttempt,
  resetSession,
  updateSession,
  isInCooldown,
} from '@/src/services/challenge.service';
import { StorageService } from '@/src/services/storage.service';
import { __setNativeModuleForTesting } from '@/src/services/app-lock.service';
import { storage } from '@/src/utils/storage';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '@/src/constants';
import { useSettingsStore } from '@/src/stores/settings.store';
import type { ThinkFirstLockNativeModule } from '@/modules/think-first-lock';
import { useAppsStore } from '@/src/stores/apps.store';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { getLocalDateString } from '@/src/services/time.service';

test('challenge session triggers cooldown at maxAttempts and resets after cooldown expires', async () => {
  await StorageService.clearAllData();

  const s1 = await recordFailedAttempt('instagram', 3, 5);
  assert.equal(s1.attempts, 1);
  assert.equal(s1.cooldownUntil, null);
  assert.equal(await isInCooldown('instagram'), false);

  const s2 = await recordFailedAttempt('instagram', 3, 5);
  assert.equal(s2.attempts, 2);
  assert.equal(s2.cooldownUntil, null);

  const s3 = await recordFailedAttempt('instagram', 3, 5);
  assert.equal(s3.attempts, 3);
  assert.ok(s3.cooldownUntil !== null && s3.cooldownUntil > Date.now());
  assert.equal(await isInCooldown('instagram'), true);

  // Simulate cooldown expiration in the past
  await updateSession({
    ...s3,
    cooldownUntil: Date.now() - 1_000,
  });

  // Expired cooldown should be cleared and grant fresh attempts
  assert.equal(await isInCooldown('instagram'), false);
  assert.equal(await getSession('instagram'), null);

  const freshAttempt = await recordFailedAttempt('instagram', 3, 5);
  assert.equal(freshAttempt.attempts, 1);
  assert.equal(freshAttempt.cooldownUntil, null);

  await resetSession('instagram');
  assert.equal(await getSession('instagram'), null);
});

test('settings store persists updates and onboarding completion', async () => {
  await StorageService.clearAllData();
  await useSettingsStore.getState().loadSettings();

  assert.equal(useSettingsStore.getState().settings.isFirstLaunch, true);
  assert.equal(useSettingsStore.getState().settings.difficulty, 'medium');

  await useSettingsStore.getState().updateDifficulty('hard');
  await useSettingsStore.getState().completeOnboarding();

  const reloaded = await StorageService.getSettings();
  assert.equal(reloaded.difficulty, 'hard');
  assert.equal(reloaded.isFirstLaunch, false);
});

test('apps store manages protection, unlock timers, and expiration cleanup', async () => {
  await StorageService.clearAllData();
  await useAppsStore.getState().loadApps();

  await useAppsStore.getState().addApp({
    id: 'app_1',
    name: 'TikTok',
    packageName: 'com.zhiliaoapp.musically',
    icon: '🎵',
    isProtected: true,
    unlockUntil: null,
    blockedCount: 0,
  });

  assert.equal(useAppsStore.getState().apps.length, 1);

  await useAppsStore.getState().unlockApp('app_1', 10);
  const unlocked = useAppsStore.getState().apps[0];
  assert.ok(unlocked.unlockUntil !== null && unlocked.unlockUntil > Date.now());

  // Force timer into the past and verify checkAndUpdateTimers re-locks it
  await StorageService.setProtectedApps([
    { ...unlocked, unlockUntil: Date.now() - 1_000 },
  ]);
  await useAppsStore.getState().loadApps();
  await useAppsStore.getState().checkAndUpdateTimers();

  assert.equal(useAppsStore.getState().apps[0].unlockUntil, null);
});

test('statistics store resets daily blocks on new local day while preserving all-time totals', async () => {
  await StorageService.clearAllData();
  await StorageService.setStatistics({
    blocksToday: 6,
    totalBlocks: 20,
    successfulUnlocks: 3,
    failedAttempts: 1,
    timeSavedMinutes: 18,
    lastResetDate: '2020-01-01',
    currentStreak: 4,
    bestStreak: 4,
    dailyHistory: [{ date: '2020-01-01', blocks: 6, timeSavedMinutes: 18 }],
  });

  await useStatisticsStore.getState().loadStats();
  const didRollOver = await useStatisticsStore.getState().checkAndResetDaily();
  assert.equal(didRollOver, true);
  assert.equal(await useStatisticsStore.getState().checkAndResetDaily(), false);

  const { stats } = useStatisticsStore.getState();
  assert.equal(stats.blocksToday, 0);
  assert.equal(stats.totalBlocks, 20);
  assert.equal(stats.timeSavedMinutes, 18);
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.bestStreak, 4);
  assert.equal(stats.lastResetDate, getLocalDateString());
  assert.equal(useStatisticsStore.getState().getSuccessRate(), 75);
});

test('recordFailedAttempt does not extend an already-active cooldown', async () => {
  await StorageService.clearAllData();

  await recordFailedAttempt('reddit', 2, 5);
  const entered = await recordFailedAttempt('reddit', 2, 5);
  assert.equal(entered.attempts, 2);
  assert.ok(entered.cooldownUntil !== null && entered.cooldownUntil > Date.now());

  const duplicate = await recordFailedAttempt('reddit', 2, 5);
  assert.equal(duplicate.attempts, 2);
  assert.equal(duplicate.cooldownUntil, entered.cooldownUntil);
});

test('StorageService merges missing fields with defaults without mutating DEFAULT_SETTINGS', async () => {
  await StorageService.clearAllData();

  // Simulate legacy partial settings object missing newer fields
  await storage.setItem(STORAGE_KEYS.SETTINGS, { difficulty: 'hard' });
  const loadedSettings = await StorageService.getSettings();
  assert.equal(loadedSettings.difficulty, 'hard');
  assert.equal(loadedSettings.unlockDuration, DEFAULT_SETTINGS.unlockDuration);
  assert.equal(loadedSettings.maxAttempts, DEFAULT_SETTINGS.maxAttempts);
  assert.equal(loadedSettings.isFirstLaunch, DEFAULT_SETTINGS.isFirstLaunch);

  // Mutating returned object must not affect DEFAULT_SETTINGS
  loadedSettings.isFirstLaunch = false;
  assert.equal(DEFAULT_SETTINGS.isFirstLaunch, true);

  // Simulate legacy partial statistics object
  await storage.setItem(STORAGE_KEYS.STATISTICS, { totalBlocks: 9 });
  const loadedStats = await StorageService.getStatistics();
  assert.equal(loadedStats.totalBlocks, 9);
  assert.equal(loadedStats.blocksToday, 0);
  assert.equal(loadedStats.timeSavedMinutes, 0);
  assert.equal(loadedStats.lastResetDate, getLocalDateString());
});

test('apps store deduplicates packageName, cleans sessions on remove, and preserves concurrent writes', async () => {
  await StorageService.clearAllData();
  await useAppsStore.getState().loadApps();

  const [added1, added2, addedDup] = await Promise.all([
    useAppsStore.getState().addApp({
      id: 'app_ig',
      name: 'Instagram',
      packageName: 'com.instagram.android',
      icon: '📷',
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    }),
    useAppsStore.getState().addApp({
      id: 'app_yt',
      name: 'YouTube',
      packageName: 'com.google.android.youtube',
      icon: '▶️',
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    }),
    useAppsStore.getState().addApp({
      id: 'app_ig_dup',
      name: 'Instagram Copy',
      packageName: '  COM.INSTAGRAM.ANDROID  ',
      icon: '📱',
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    }),
  ]);

  assert.equal(added1, true);
  assert.equal(added2, true);
  assert.equal(addedDup, false);
  assert.equal(useAppsStore.getState().apps.length, 2);

  // Concurrent toggles on separate apps should both stick
  await Promise.all([
    useAppsStore.getState().toggleProtection('app_ig'),
    useAppsStore.getState().toggleProtection('app_yt'),
  ]);
  const persistedApps = await StorageService.getProtectedApps();
  assert.equal(persistedApps.length, 2);
  assert.equal(persistedApps.every((a) => a.isProtected === false), true);

  // Removing an app should also remove its persisted challenge session
  await recordFailedAttempt('app_ig', 3, 5);
  assert.notEqual(await getSession('app_ig'), null);
  await useAppsStore.getState().removeApp('app_ig');
  assert.equal(await getSession('app_ig'), null);
  assert.equal(useAppsStore.getState().apps.length, 1);
});

test('settings and statistics stores preserve concurrent updates', async () => {
  await StorageService.clearAllData();
  await Promise.all([
    useSettingsStore.getState().loadSettings(),
    useStatisticsStore.getState().loadStats(),
  ]);

  await Promise.all([
    useSettingsStore.getState().updateDifficulty('hard'),
    useSettingsStore.getState().updateUnlockDuration(15),
    useSettingsStore.getState().updateMaxAttempts(5),
    useSettingsStore.getState().completeOnboarding(),
  ]);

  const savedSettings = await StorageService.getSettings();
  assert.equal(savedSettings.difficulty, 'hard');
  assert.equal(savedSettings.unlockDuration, 15);
  assert.equal(savedSettings.maxAttempts, 5);
  assert.equal(savedSettings.isFirstLaunch, false);

  await Promise.all([
    useStatisticsStore.getState().incrementBlocks(),
    useStatisticsStore.getState().incrementFailedAttempts(),
    useStatisticsStore.getState().addTimeSaved(3),
  ]);

  const savedStats = await StorageService.getStatistics();
  assert.equal(savedStats.blocksToday, 1);
  assert.equal(savedStats.totalBlocks, 1);
  assert.equal(savedStats.failedAttempts, 1);
  assert.equal(savedStats.timeSavedMinutes, 3);
  assert.equal(savedStats.currentStreak, 1);
  assert.equal(savedStats.bestStreak, 1);
  assert.equal(savedStats.dailyHistory.length, 1);
  assert.equal(savedStats.dailyHistory[0].blocks, 1);
  assert.equal(savedStats.dailyHistory[0].timeSavedMinutes, 3);
});

test('Phase 4 settings (theme, haptics, schedule) persist and sync schedule natively, and daily app block counts reset', async () => {
  const syncedSchedules: string[] = [];
  const mockNative: ThinkFirstLockNativeModule = {
    checkPermissions: async () => ({
      accessibilityEnabled: true,
      overlayPermissionGranted: false,
      canDetectApps: true,
      isNativeSupported: true,
    }),
    isMonitoringActive: () => true,
    syncProtectedApps: async () => true,
    syncSchedule: async (json: string) => {
      syncedSchedules.push(json);
      return true;
    },
    getInstalledApps: async () => [],
    openAccessibilitySettings: async () => true,
    openOverlaySettings: async () => true,
    launchApp: async () => true,
    goToHome: async () => true,
  };

  __setNativeModuleForTesting(mockNative);

  try {
    await StorageService.clearAllData();
    await Promise.all([
      useSettingsStore.getState().loadSettings(),
      useAppsStore.getState().loadApps(),
    ]);

    await Promise.all([
      useSettingsStore.getState().updateTheme('dark'),
      useSettingsStore.getState().updateHapticsEnabled(false),
      useSettingsStore.getState().updateSchedule({
        enabled: true,
        startMinutes: 22 * 60,
        endMinutes: 7 * 60,
      }),
    ]);

    const reloaded = await StorageService.getSettings();
    assert.equal(reloaded.theme, 'dark');
    assert.equal(reloaded.hapticsEnabled, false);
    assert.deepEqual(reloaded.schedule, {
      enabled: true,
      startMinutes: 22 * 60,
      endMinutes: 7 * 60,
    });

    assert.ok(syncedSchedules.length >= 1);
    const lastSchedule = JSON.parse(syncedSchedules[syncedSchedules.length - 1]);
    assert.deepEqual(lastSchedule, {
      enabled: true,
      startMinutes: 22 * 60,
      endMinutes: 7 * 60,
    });

    // Per-app daily block count increments and resets cleanly on midnight rollover
    await useAppsStore.getState().addApp({
      id: 'app_blocks',
      name: 'Reddit',
      packageName: 'com.reddit.frontpage',
      icon: '🤖',
      isProtected: true,
      unlockUntil: null,
      blockedCount: 0,
    });
    await useAppsStore.getState().incrementBlockCount('app_blocks');
    await useAppsStore.getState().incrementBlockCount('app_blocks');
    assert.equal(useAppsStore.getState().apps[0].blockedCount, 2);

    await useAppsStore.getState().resetDailyBlockCounts();
    assert.equal(useAppsStore.getState().apps[0].blockedCount, 0);
    const persistedApps = await StorageService.getProtectedApps();
    assert.equal(persistedApps[0].blockedCount, 0);
  } finally {
    __setNativeModuleForTesting(undefined);
  }
});
