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
import { useSettingsStore } from '@/src/stores/settings.store';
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
  });

  await useStatisticsStore.getState().loadStats();
  await useStatisticsStore.getState().checkAndResetDaily();

  const { stats } = useStatisticsStore.getState();
  assert.equal(stats.blocksToday, 0);
  assert.equal(stats.totalBlocks, 20);
  assert.equal(stats.timeSavedMinutes, 18);
  assert.equal(stats.lastResetDate, getLocalDateString());
  assert.equal(useStatisticsStore.getState().getSuccessRate(), 75);
});
