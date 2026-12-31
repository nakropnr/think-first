/**
 * App Lifecycle & Shared Countdown Clock Module
 *
 * Centralizes cross-store lifecycle invariants behind one deep interface:
 * - `hydrateAll(now?)`: boots all persisted stores and runs maintenance
 * - `runMaintenance(now?)`: atomically runs local midnight rollover across
 *   statistics + per-app daily block counts, expires unlock timers, and
 *   refreshes Native Protection status
 * - `clearAllAndReset(now?)`: abandons active challenges, drains & wipes
 *   storage, and cleanly reloads every store
 * - Single shared 1-second countdown clock (`now` + `bindSharedClock()`) that
 *   runs ONLY while an active Unlock Window or Cooldown exists, eliminating
 *   competing per-screen `setInterval` loops across Home, Apps, and Lock Screen.
 */

import { create } from 'zustand';
import { TIMING } from '@/src/constants';
import { StorageService } from '@/src/services/storage.service';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useAppsStore } from '@/src/stores/apps.store';
import { useStatisticsStore } from '@/src/stores/statistics.store';
import { useChallengeStore } from '@/src/stores/challenge.store';
import { useProtectionStore } from '@/src/stores/protection.store';

function hasActiveCountdown(): boolean {
  const hasActiveUnlock = useAppsStore
    .getState()
    .apps.some((app) => app.unlockUntil !== null);
  if (hasActiveUnlock) return true;

  const challenge = useChallengeStore.getState();
  return challenge.status === 'cooldown' && challenge.cooldownUntil !== null;
}

export interface LifecycleState {
  now: number;
  isHydrated: boolean;

  hydrateAll: (now?: number) => Promise<void>;
  runMaintenance: (now?: number) => Promise<void>;
  clearAllAndReset: (now?: number) => Promise<void>;
  tick: (now?: number) => Promise<void>;
}

export const useLifecycleStore = create<LifecycleState>((set) => ({
  now: Date.now(),
  isHydrated: false,

  /**
   * Hydrate every persisted store on cold start, then run maintenance.
   */
  hydrateAll: async (now: number = Date.now()) => {
    try {
      await Promise.all([
        useSettingsStore.getState().loadSettings(),
        useAppsStore.getState().loadApps(),
        useStatisticsStore.getState().loadStats(),
      ]);
      await useLifecycleStore.getState().runMaintenance(now);
    } finally {
      set({ isHydrated: true, now });
    }
  },

  /**
   * Run cross-store maintenance atomically:
   * - Local midnight rollover across stats AND per-app daily block counts
   * - Re-lock expired unlock windows
   * - Refresh Native Protection permission/service status
   */
  runMaintenance: async (now: number = Date.now()) => {
    set({ now });
    const [didRollOver] = await Promise.all([
      useStatisticsStore.getState().checkAndResetDaily(now),
      useAppsStore.getState().checkAndUpdateTimers(now),
      useProtectionStore.getState().refreshStatus(),
    ]);
    if (didRollOver) {
      await useAppsStore.getState().resetDailyBlockCounts();
    }
  },

  /**
   * Full data wipe and clean reload of every store (used by Settings → Clear All Data).
   */
  clearAllAndReset: async (now: number = Date.now()) => {
    await useChallengeStore.getState().abandonChallenge();
    await StorageService.clearAllData();
    useProtectionStore.getState().reset();
    await Promise.all([
      useSettingsStore.getState().loadSettings(),
      useAppsStore.getState().loadApps(),
      useStatisticsStore.getState().loadStats(),
    ]);
    await useProtectionStore.getState().refreshStatus();
    set({ now });
  },

  /**
   * Advance the shared countdown clock once and process any expired unlock
   * timers or cooldowns.
   */
  tick: async (now: number = Date.now()) => {
    set({ now });

    const appsState = useAppsStore.getState();
    const challengeState = useChallengeStore.getState();
    const tasks: Promise<unknown>[] = [];

    if (appsState.apps.some((app) => app.unlockUntil !== null)) {
      tasks.push(appsState.checkAndUpdateTimers(now));
    }
    if (
      challengeState.status === 'cooldown' &&
      challengeState.cooldownUntil !== null
    ) {
      tasks.push(challengeState.checkCooldownExpiry(now));
    }

    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  },
}));

/**
 * Bind ONE shared 1-second interval for the whole app.
 * Automatically starts when any unlock window or cooldown becomes active
 * and stops immediately when none remain. Returns a cleanup function.
 */
export function bindSharedClock(): () => void {
  let intervalId: ReturnType<typeof setInterval> | null = null;

  const syncTimer = () => {
    const active = hasActiveCountdown();
    if (active && intervalId === null) {
      useLifecycleStore.setState({ now: Date.now() });
      intervalId = setInterval(() => {
        void useLifecycleStore.getState().tick(Date.now());
      }, TIMING.TIMER_CHECK_INTERVAL);
    } else if (!active && intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };

  syncTimer();
  const unsubApps = useAppsStore.subscribe(syncTimer);
  const unsubChallenge = useChallengeStore.subscribe(syncTimer);

  return () => {
    unsubApps();
    unsubChallenge();
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };
}
