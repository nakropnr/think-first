import test from 'node:test';
import assert from 'node:assert/strict';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StorageService } from '@/src/services/storage.service';
import {
  createAndroidNativeLockAdapter,
  resetNativeLockAdapter,
  setNativeLockAdapter,
} from '@/src/services/app-lock.service';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '@/src/constants';
import { useSettingsStore } from '@/src/stores/settings.store';
import type { ThinkFirstLockNativeModule } from '@/modules/think-first-lock';
import {
  buildAppCatalog,
  createProtectedApp,
  useAppsStore,
} from '@/src/stores/apps.store';
import {
  buildWeeklyActivityBars,
  calculateCurrentStreak,
  getMotivationalMessage,
  useStatisticsStore,
} from '@/src/stores/statistics.store';
import { useChallengeStore } from '@/src/stores/challenge.store';
import { useLifecycleStore } from '@/src/stores/lifecycle.store';
import { getLocalDateString } from '@/src/services/time.service';

async function resetAllStoresForTest() {
  await useChallengeStore.getState().abandonChallenge();
  await StorageService.clearAllData();
  await Promise.all([
    useSettingsStore.getState().loadSettings(),
    useAppsStore.getState().loadApps(),
    useStatisticsStore.getState().loadStats(),
  ]);
}

test('Challenge Engine unlocks on correct answer without crediting timeSaved and suppresses duplicate blocks while unlocked', async () => {
  await resetAllStoresForTest();
  await useAppsStore.getState().addApp({
    id: 'app_ig',
    name: 'Instagram',
    packageName: 'com.instagram.android',
    icon: '📷',
    isProtected: true,
    unlockUntil: null,
    blockedCount: 0,
  });

  const t0 = Date.now();
  await useChallengeStore.getState().startChallenge('app_ig', t0);

  const started = useChallengeStore.getState();
  assert.equal(started.status, 'challenging');
  assert.ok(started.problem !== null);
  assert.equal(useAppsStore.getState().apps[0].blockedCount, 1);
  assert.equal(useStatisticsStore.getState().stats.blocksToday, 1);

  // Solve correctly
  const outcome = await useChallengeStore
    .getState()
    .submitAnswer(String(started.problem.answer), t0 + 1_000);
  assert.deepEqual(outcome, { kind: 'unlocked' });
  assert.equal(useChallengeStore.getState().status, 'unlocked');
  assert.equal(useStatisticsStore.getState().stats.successfulUnlocks, 1);
  assert.ok(
    useAppsStore.getState().apps[0].unlockUntil !== null &&
      useAppsStore.getState().apps[0].unlockUntil! > t0
  );

  // Subsequent unmount / abandon after unlock must NEVER credit timeSavedMinutes
  await useChallengeStore.getState().abandonChallenge();
  assert.equal(useStatisticsStore.getState().stats.timeSavedMinutes, 0);

  // Re-opening lock screen while app is already unlocked must not double-count blocks
  await useChallengeStore.getState().startChallenge('app_ig', t0 + 2_000);
  assert.equal(useAppsStore.getState().apps[0].blockedCount, 1);
  assert.equal(useStatisticsStore.getState().stats.blocksToday, 1);
  await useChallengeStore.getState().abandonChallenge();
  assert.equal(useStatisticsStore.getState().stats.timeSavedMinutes, 0);
});

test('Challenge Engine credits resisted timeSaved once on abandon and on singleTask app switch', async () => {
  await resetAllStoresForTest();
  await useAppsStore.getState().addApp({
    id: 'app_ig',
    name: 'Instagram',
    packageName: 'com.instagram.android',
    icon: '📷',
    isProtected: true,
    unlockUntil: null,
    blockedCount: 0,
  });
  await useAppsStore.getState().addApp({
    id: 'app_tt',
    name: 'TikTok',
    packageName: 'com.zhiliaoapp.musically',
    icon: '🎵',
    isProtected: true,
    unlockUntil: null,
    blockedCount: 0,
  });

  // Start and abandon without unlocking -> +3 min once (idempotent on repeated abandon)
  await useChallengeStore.getState().startChallenge('app_ig');
  await useChallengeStore.getState().abandonChallenge();
  await useChallengeStore.getState().abandonChallenge();
  assert.equal(useStatisticsStore.getState().stats.timeSavedMinutes, 3);

  // Switching directly from app_ig -> app_tt (singleTask reuse) credits app_ig before starting app_tt
  await useChallengeStore.getState().startChallenge('app_ig');
  await useChallengeStore.getState().startChallenge('app_tt');
  assert.equal(useStatisticsStore.getState().stats.timeSavedMinutes, 6);
  assert.equal(useChallengeStore.getState().appId, 'app_tt');

  // Abandoning app_tt credits its resisted block too
  await useChallengeStore.getState().abandonChallenge();
  assert.equal(useStatisticsStore.getState().stats.timeSavedMinutes, 9);
});

test('Challenge Engine enters cooldown at maxAttempts without extending it, suppresses duplicate blocks, and recovers on expiry', async () => {
  await resetAllStoresForTest();
  await useSettingsStore
    .getState()
    .updateSettings({ maxAttempts: 2, cooldownDuration: 5 });
  await useAppsStore.getState().addApp({
    id: 'app_reddit',
    name: 'Reddit',
    packageName: 'com.reddit.frontpage',
    icon: '🤖',
    isProtected: true,
    unlockUntil: null,
    blockedCount: 0,
  });

  const t0 = 1_700_000_000_000;
  await useChallengeStore.getState().startChallenge('app_reddit', t0);
  const firstProblem = useChallengeStore.getState().problem!;

  // Attempt 1 (wrong) -> retry
  const r1 = await useChallengeStore
    .getState()
    .submitAnswer(String(firstProblem.answer + 1), t0 + 1_000);
  assert.deepEqual(r1, { kind: 'retry', attempts: 1 });
  assert.equal(useChallengeStore.getState().status, 'challenging');
  assert.equal(useStatisticsStore.getState().stats.timeSavedMinutes, 0);

  useChallengeStore.getState().advanceToNextProblem();
  const secondProblem = useChallengeStore.getState().problem!;

  // Attempt 2 (wrong) -> cooldown + single +3 min timeSaved credit
  const r2 = await useChallengeStore
    .getState()
    .submitAnswer(String(secondProblem.answer + 1), t0 + 2_000);
  assert.equal(r2.kind, 'cooldown');
  assert.equal(r2.attempts, 2);
  const enteredCooldownUntil = r2.cooldownUntil;
  assert.equal(enteredCooldownUntil, t0 + 2_000 + 5 * 60 * 1000);
  assert.equal(useChallengeStore.getState().status, 'cooldown');
  assert.equal(useStatisticsStore.getState().stats.timeSavedMinutes, 3);
  assert.equal(useStatisticsStore.getState().stats.failedAttempts, 2);

  // Submitting again while in cooldown is ignored and never extends cooldownUntil
  const dup = await useChallengeStore
    .getState()
    .submitAnswer('999', t0 + 30_000);
  assert.deepEqual(dup, { kind: 'ignored' });
  assert.equal(useChallengeStore.getState().cooldownUntil, enteredCooldownUntil);

  // Abandoning from cooldown does not double-credit timeSavedMinutes
  await useChallengeStore.getState().abandonChallenge();
  assert.equal(useStatisticsStore.getState().stats.timeSavedMinutes, 3);

  // Re-opening during active cooldown resumes cooldown without adding a new Block
  await useChallengeStore.getState().startChallenge('app_reddit', t0 + 60_000);
  assert.equal(useChallengeStore.getState().status, 'cooldown');
  assert.equal(useChallengeStore.getState().cooldownUntil, enteredCooldownUntil);
  assert.equal(useAppsStore.getState().apps[0].blockedCount, 1);
  assert.equal(useStatisticsStore.getState().stats.blocksToday, 1);

  // Before expiry: checkCooldownExpiry does not recover
  assert.equal(
    await useChallengeStore.getState().checkCooldownExpiry(enteredCooldownUntil - 1),
    false
  );
  assert.equal(useChallengeStore.getState().status, 'cooldown');

  // After expiry: checkCooldownExpiry clears session and recovers into a fresh challenge
  assert.equal(
    await useChallengeStore.getState().checkCooldownExpiry(enteredCooldownUntil + 1_000),
    true
  );
  const recovered = useChallengeStore.getState();
  assert.equal(recovered.status, 'challenging');
  assert.equal(recovered.attempts, 0);
  assert.equal(recovered.cooldownUntil, null);
  assert.ok(recovered.problem !== null);
  assert.deepEqual(await StorageService.getChallengeSessions(), {});
});

test('settings store persists updates and onboarding completion', async () => {
  await resetAllStoresForTest();

  assert.equal(useSettingsStore.getState().settings.isFirstLaunch, true);
  assert.equal(useSettingsStore.getState().settings.difficulty, 'medium');

  await useSettingsStore
    .getState()
    .updateSettings({ difficulty: 'hard', isFirstLaunch: false });

  const reloaded = await StorageService.getSettings();
  assert.equal(reloaded.difficulty, 'hard');
  assert.equal(reloaded.isFirstLaunch, false);
});

test('apps store manages protection, unlock timers, and expiration cleanup', async () => {
  await resetAllStoresForTest();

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
  await resetAllStoresForTest();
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

test('StorageService merges missing fields with defaults without mutating DEFAULT_SETTINGS', async () => {
  await resetAllStoresForTest();

  // Simulate legacy partial settings object missing newer fields
  await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify({ difficulty: 'hard' }));
  const loadedSettings = await StorageService.getSettings();
  assert.equal(loadedSettings.difficulty, 'hard');
  assert.equal(loadedSettings.unlockDuration, DEFAULT_SETTINGS.unlockDuration);
  assert.equal(loadedSettings.maxAttempts, DEFAULT_SETTINGS.maxAttempts);
  assert.equal(loadedSettings.isFirstLaunch, DEFAULT_SETTINGS.isFirstLaunch);

  // Mutating returned object must not affect DEFAULT_SETTINGS
  loadedSettings.isFirstLaunch = false;
  assert.equal(DEFAULT_SETTINGS.isFirstLaunch, true);

  // Simulate legacy partial statistics object
  await AsyncStorage.setItem(STORAGE_KEYS.STATISTICS, JSON.stringify({ totalBlocks: 9 }));
  const loadedStats = await StorageService.getStatistics();
  assert.equal(loadedStats.totalBlocks, 9);
  assert.equal(loadedStats.blocksToday, 0);
  assert.equal(loadedStats.timeSavedMinutes, 0);
  assert.equal(loadedStats.lastResetDate, getLocalDateString());
});

test('StorageService serializes concurrent session mutations and enforces a clearAllData() barrier', async () => {
  await StorageService.clearAllData();

  // Concurrent atomic mutations to distinct apps must both persist
  await Promise.all([
    StorageService.updateChallengeSessions((sessions) => {
      sessions['app_a'] = {
        appId: 'app_a',
        attempts: 1,
        cooldownUntil: null,
        lastAttempt: 100,
      };
      return { nextSessions: sessions, changed: true, result: undefined };
    }),
    StorageService.updateChallengeSessions((sessions) => {
      sessions['app_b'] = {
        appId: 'app_b',
        attempts: 2,
        cooldownUntil: null,
        lastAttempt: 200,
      };
      return { nextSessions: sessions, changed: true, result: undefined };
    }),
  ]);

  const merged = await StorageService.getChallengeSessions();
  assert.deepEqual(Object.keys(merged).sort(), ['app_a', 'app_b']);

  // Firing writes immediately before clearAllData() must drain before wiping (no resurrection)
  const pendingWrite = StorageService.setSettings({
    ...DEFAULT_SETTINGS,
    difficulty: 'hard',
  });
  const pendingClear = StorageService.clearAllData();
  await Promise.all([pendingWrite, pendingClear]);

  const afterClear = await StorageService.getSettings();
  assert.equal(afterClear.difficulty, DEFAULT_SETTINGS.difficulty);
  assert.deepEqual(await StorageService.getChallengeSessions(), {});
});

test('apps store deduplicates packageName, cleans sessions on remove, and preserves concurrent writes', async () => {
  await resetAllStoresForTest();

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

  // Removing an app should clear both its persisted session and active Challenge Engine state
  await useChallengeStore.getState().startChallenge('app_ig');
  const p = useChallengeStore.getState().problem!;
  await useChallengeStore.getState().submitAnswer(String(p.answer + 1));
  assert.ok((await StorageService.getChallengeSessions())['app_ig']);

  await useAppsStore.getState().removeApp('app_ig');
  assert.equal((await StorageService.getChallengeSessions())['app_ig'], undefined);
  assert.equal(useChallengeStore.getState().status, 'idle');
  assert.equal(useAppsStore.getState().apps.length, 1);
});

test('settings and statistics stores preserve concurrent updates', async () => {
  await resetAllStoresForTest();

  await Promise.all([
    useSettingsStore.getState().updateSettings({ difficulty: 'hard' }),
    useSettingsStore.getState().updateSettings({ unlockDuration: 15 }),
    useSettingsStore.getState().updateSettings({ maxAttempts: 5 }),
    useSettingsStore.getState().updateSettings({ isFirstLaunch: false }),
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
      usageStatsGranted: true,
      overlayPermissionGranted: true,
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
    openUsageAccessSettings: async () => true,
    openOverlaySettings: async () => true,
    launchApp: async () => true,
    goToHome: async () => true,
  };

  setNativeLockAdapter(createAndroidNativeLockAdapter(mockNative));

  try {
    await resetAllStoresForTest();

    await Promise.all([
      useSettingsStore.getState().updateSettings({ theme: 'dark' }),
      useSettingsStore.getState().updateSettings({ hapticsEnabled: false }),
      useSettingsStore.getState().updateSettings({
        schedule: {
          enabled: true,
          startMinutes: 22 * 60,
          endMinutes: 7 * 60,
        },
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
    resetNativeLockAdapter();
  }
});

test('App Lifecycle & Clock runs atomic midnight rollover, shared tick expiry, and full clearAllAndReset', async () => {
  await useLifecycleStore.getState().clearAllAndReset();

  const day1 = new Date(2026, 4, 10, 10, 0, 0).getTime();
  const day2 = new Date(2026, 4, 11, 8, 0, 0).getTime();

  await useSettingsStore
    .getState()
    .updateSettings({ difficulty: 'hard', maxAttempts: 1, cooldownDuration: 5 });
  await useAppsStore.getState().addApp({
    id: 'app_life',
    name: 'Instagram',
    packageName: 'com.instagram.android',
    icon: '📷',
    isProtected: true,
    unlockUntil: day1 + 60_000,
    blockedCount: 3,
  });
  await StorageService.setStatistics({
    blocksToday: 3,
    totalBlocks: 10,
    successfulUnlocks: 2,
    failedAttempts: 1,
    timeSavedMinutes: 9,
    lastResetDate: getLocalDateString(new Date(day1)),
    currentStreak: 2,
    bestStreak: 2,
    dailyHistory: [{ date: getLocalDateString(new Date(day1)), blocks: 3, timeSavedMinutes: 9 }],
  });

  // Hydrate on day1 -> preserves day1 blocks and active unlock
  await useLifecycleStore.getState().hydrateAll(day1);
  assert.equal(useLifecycleStore.getState().isHydrated, true);
  assert.equal(useStatisticsStore.getState().stats.blocksToday, 3);
  assert.equal(useAppsStore.getState().apps[0].blockedCount, 3);
  assert.equal(useAppsStore.getState().apps[0].unlockUntil, day1 + 60_000);

  // Shared clock tick past unlockUntil re-locks the app automatically
  await useLifecycleStore.getState().tick(day1 + 61_000);
  assert.equal(useAppsStore.getState().apps[0].unlockUntil, null);

  // Shared clock tick past cooldownUntil recovers Challenge Engine automatically
  await useChallengeStore.getState().startChallenge('app_life', day1 + 70_000);
  const prob = useChallengeStore.getState().problem!;
  const coolOutcome = await useChallengeStore
    .getState()
    .submitAnswer(String(prob.answer + 1), day1 + 71_000);
  assert.equal(coolOutcome.kind, 'cooldown');
  await useLifecycleStore.getState().tick(coolOutcome.cooldownUntil + 1_000);
  assert.equal(useChallengeStore.getState().status, 'challenging');

  // Maintenance on day2 atomically resets BOTH statistics.blocksToday AND per-app blockedCount
  await useLifecycleStore.getState().runMaintenance(day2);
  assert.equal(useStatisticsStore.getState().stats.blocksToday, 0);
  assert.equal(useAppsStore.getState().apps[0].blockedCount, 0);
  assert.equal(useStatisticsStore.getState().stats.totalBlocks, 11);

  // clearAllAndReset wipes storage, abandons active challenge, and restores defaults across all stores
  await useLifecycleStore.getState().clearAllAndReset(day2);
  assert.equal(useChallengeStore.getState().status, 'idle');
  assert.equal(useAppsStore.getState().apps.length, 0);
  assert.equal(useSettingsStore.getState().settings.difficulty, DEFAULT_SETTINGS.difficulty);
  assert.equal(useStatisticsStore.getState().stats.totalBlocks, 0);
});

test('App Catalog deduplicates protected/suggested/installed lists and filters search queries', () => {
  const ig = createProtectedApp({
    name: 'Instagram',
    packageName: 'COM.INSTAGRAM.ANDROID',
    icon: '📷',
  });
  const custom = createProtectedApp({ name: 'My Forum' });
  assert.equal(custom.packageName, 'custom.my.forum');
  assert.equal(custom.icon, '📱');

  const suggested = [
    { name: 'Instagram', packageName: 'com.instagram.android', icon: '📷' },
    { name: 'TikTok', packageName: 'com.zhiliaoapp.musically', icon: '🎵' },
  ];
  const installed = [
    { name: 'Instagram', packageName: 'com.instagram.android', icon: null },
    { name: 'TikTok', packageName: 'com.zhiliaoapp.musically', icon: null },
    { name: 'LinkedIn', packageName: 'com.linkedin.android', icon: 'data:image/png;base64,abc' },
  ];

  const full = buildAppCatalog([ig, custom], suggested, installed, '');
  assert.equal(full.protectedApps.length, 2);
  assert.deepEqual(full.suggestedApps.map((s) => s.name), ['TikTok']);
  assert.deepEqual(full.installedApps.map((i) => i.name), ['LinkedIn']);

  const filtered = buildAppCatalog([ig, custom], suggested, installed, 'linkedin');
  assert.equal(filtered.protectedApps.length, 0);
  assert.equal(filtered.suggestedApps.length, 0);
  assert.deepEqual(filtered.installedApps.map((i) => i.name), ['LinkedIn']);
});

test('Statistics Insights compute streaks, 7-day activity bars, and motivational tiers', () => {
  const ref = new Date(2026, 5, 10, 14, 0, 0); // 2026-06-10
  const history = [
    { date: '2026-06-08', blocks: 2, timeSavedMinutes: 3 },
    { date: '2026-06-09', blocks: 1, timeSavedMinutes: 3 },
    { date: '2026-06-10', blocks: 4, timeSavedMinutes: 6 },
  ];

  assert.equal(calculateCurrentStreak(history, ref), 3);
  assert.equal(calculateCurrentStreak(history.slice(0, 2), ref), 2);
  assert.equal(calculateCurrentStreak([history[0]], ref), 0);

  const bars = buildWeeklyActivityBars(history, ref);
  assert.equal(bars.length, 7);
  assert.equal(bars[6].date, '2026-06-10');
  assert.equal(bars[6].isToday, true);
  assert.equal(bars[6].heightPct, 100);
  assert.equal(bars[0].blocks, 0);
  assert.equal(bars[0].heightPct, 6);

  assert.equal(getMotivationalMessage(0, 0).emoji, '🎯');
  assert.equal(getMotivationalMessage(2, 3).emoji, '🌱');
  assert.match(getMotivationalMessage(5, 12).message, /12 minutes/);
  assert.equal(getMotivationalMessage(15, 30).emoji, '🚀');
});
