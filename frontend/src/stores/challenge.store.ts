/**
 * Challenge Engine Store (Deep Module)
 *
 * Owns the complete lifecycle of an app-lock challenge behind one interface:
 * - Loading and serializing per-app Challenge Sessions via StorageService
 * - Suppressing duplicate Blocks when already unlocked or mid-Cooldown
 * - Evaluating math answers, unlocking apps, and resetting sessions
 * - Triggering Cooldown (without extending an active Cooldown) and recovering on expiry
 * - Crediting Resisted Block timeSavedMinutes (+3 min) at most once per Block
 */

import { create } from 'zustand';
import { ChallengeSession, MathProblem } from '@/src/types';
import { StorageService } from '@/src/services/storage.service';
import { generateMathProblem, validateAnswer } from '@/src/services/math.service';
import { useAppsStore } from '@/src/stores/apps.store';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useStatisticsStore } from '@/src/stores/statistics.store';

const RESISTED_BLOCK_MINUTES_SAVED = 3;

export type ChallengeStatus =
  | 'idle'
  | 'loading'
  | 'not_found'
  | 'challenging'
  | 'cooldown'
  | 'unlocked';

export type SubmitAnswerOutcome =
  | { kind: 'ignored' }
  | { kind: 'unlocked' }
  | { kind: 'retry'; attempts: number }
  | { kind: 'cooldown'; attempts: number; cooldownUntil: number };

async function readActiveSession(
  appId: string,
  now: number
): Promise<ChallengeSession | null> {
  return StorageService.updateChallengeSessions((sessions) => {
    const session = sessions[appId];
    if (!session) {
      return { nextSessions: sessions, changed: false, result: null };
    }

    if (session.cooldownUntil !== null && session.cooldownUntil <= now) {
      delete sessions[appId];
      return { nextSessions: sessions, changed: true, result: null };
    }

    return { nextSessions: sessions, changed: false, result: session };
  });
}

async function persistFailedAttempt(
  appId: string,
  maxAttempts: number,
  cooldownMinutes: number,
  now: number
): Promise<ChallengeSession> {
  return StorageService.updateChallengeSessions((sessions) => {
    const existing = sessions[appId];

    // Never overwrite or extend an already-active cooldown
    if (existing?.cooldownUntil && existing.cooldownUntil > now) {
      return { nextSessions: sessions, changed: false, result: existing };
    }

    const activeExisting =
      existing && (existing.cooldownUntil === null || existing.cooldownUntil > now)
        ? existing
        : null;

    const attempts = (activeExisting?.attempts ?? 0) + 1;
    const session: ChallengeSession = {
      appId,
      attempts,
      cooldownUntil:
        attempts >= maxAttempts ? now + cooldownMinutes * 60 * 1000 : null,
      lastAttempt: now,
    };

    sessions[appId] = session;
    return { nextSessions: sessions, changed: true, result: session };
  });
}

async function deletePersistedSession(appId: string): Promise<void> {
  await StorageService.updateChallengeSessions((sessions) => {
    if (!(appId in sessions)) {
      return { nextSessions: sessions, changed: false, result: undefined };
    }
    delete sessions[appId];
    return { nextSessions: sessions, changed: true, result: undefined };
  });
}

// Monotonic token to discard stale async startChallenge completions
let activeRunToken = 0;
let isSubmitting = false;

interface ChallengeInternalFlags {
  didRecordBlock: boolean;
  didUnlock: boolean;
  didAwardTimeSaved: boolean;
}

const EMPTY_FLAGS: ChallengeInternalFlags = {
  didRecordBlock: false,
  didUnlock: false,
  didAwardTimeSaved: false,
};

let internalFlags: ChallengeInternalFlags = { ...EMPTY_FLAGS };

async function awardResistedTimeSavedIfEligible(): Promise<boolean> {
  if (
    internalFlags.didRecordBlock &&
    !internalFlags.didUnlock &&
    !internalFlags.didAwardTimeSaved
  ) {
    internalFlags.didAwardTimeSaved = true;
    await useStatisticsStore
      .getState()
      .addTimeSaved(RESISTED_BLOCK_MINUTES_SAVED);
    return true;
  }
  return false;
}

export interface ChallengeEngineState {
  status: ChallengeStatus;
  appId: string | null;
  problem: MathProblem | null;
  attempts: number;
  cooldownUntil: number | null;

  startChallenge: (appId: string, now?: number) => Promise<void>;
  submitAnswer: (rawAnswer: string, now?: number) => Promise<SubmitAnswerOutcome>;
  advanceToNextProblem: () => void;
  checkCooldownExpiry: (now?: number) => Promise<boolean>;
  abandonChallenge: () => Promise<void>;
  clearAppSession: (appId: string) => Promise<void>;
}

export const useChallengeStore = create<ChallengeEngineState>((set, get) => ({
  status: 'idle',
  appId: null,
  problem: null,
  attempts: 0,
  cooldownUntil: null,

  /**
   * Start or resume a challenge for a Protected App.
   * Finalizes any prior un-unlocked challenge before switching apps.
   */
  startChallenge: async (appId: string, now: number = Date.now()) => {
    const token = ++activeRunToken;

    // Credit prior resisted block if switching apps mid-challenge (e.g. Android singleTask)
    await awardResistedTimeSavedIfEligible();
    if (token !== activeRunToken) return;

    internalFlags = { ...EMPTY_FLAGS };
    set({
      status: 'loading',
      appId,
      problem: null,
      attempts: 0,
      cooldownUntil: null,
    });

    const targetApp = useAppsStore.getState().apps.find((a) => a.id === appId);
    if (!targetApp) {
      if (token === activeRunToken) {
        set({ status: 'not_found' });
      }
      return;
    }

    const existingSession = await readActiveSession(targetApp.id, now);
    if (token !== activeRunToken) return;

    const alreadyInCooldown =
      existingSession?.cooldownUntil !== null &&
      existingSession?.cooldownUntil !== undefined &&
      existingSession.cooldownUntil > now;
    const alreadyUnlocked =
      targetApp.unlockUntil !== null && targetApp.unlockUntil > now;

    // Record a new Block only when the app wasn't already unlocked or mid-cooldown
    if (!alreadyInCooldown && !alreadyUnlocked) {
      internalFlags.didRecordBlock = true;
      await useAppsStore.getState().incrementBlockCount(targetApp.id);
      await useStatisticsStore.getState().incrementBlocks();
      if (token !== activeRunToken) return;
    }

    if (alreadyInCooldown && existingSession) {
      set({
        status: 'cooldown',
        appId: targetApp.id,
        problem: null,
        attempts: existingSession.attempts,
        cooldownUntil: existingSession.cooldownUntil,
      });
      return;
    }

    const difficulty = useSettingsStore.getState().settings.difficulty;
    set({
      status: 'challenging',
      appId: targetApp.id,
      problem: generateMathProblem(difficulty),
      attempts: existingSession?.attempts ?? 0,
      cooldownUntil: null,
    });
  },

  /**
   * Evaluate the user's answer and apply all domain state transitions atomically.
   */
  submitAnswer: async (
    rawAnswer: string,
    now: number = Date.now()
  ): Promise<SubmitAnswerOutcome> => {
    const { status, appId, problem } = get();
    if (isSubmitting || status !== 'challenging' || !appId || !problem) {
      return { kind: 'ignored' };
    }

    isSubmitting = true;
    try {
      const token = activeRunToken;
      const settings = useSettingsStore.getState().settings;
      const isCorrect = validateAnswer(rawAnswer, problem.answer);

      if (isCorrect) {
        internalFlags.didUnlock = true;
        set({ status: 'unlocked' });

        await useStatisticsStore.getState().incrementSuccessfulUnlocks();
        await useAppsStore.getState().unlockApp(appId, settings.unlockDuration);
        await deletePersistedSession(appId);

        if (token === activeRunToken) {
          set({ attempts: 0, cooldownUntil: null });
        }
        return { kind: 'unlocked' };
      }

      // Wrong answer
      const updatedSession = await persistFailedAttempt(
        appId,
        settings.maxAttempts,
        settings.cooldownDuration,
        now
      );
      await useStatisticsStore.getState().incrementFailedAttempts();

      if (token !== activeRunToken) {
        return { kind: 'ignored' };
      }

      if (
        updatedSession.cooldownUntil !== null &&
        updatedSession.cooldownUntil > now
      ) {
        await awardResistedTimeSavedIfEligible();
        if (token !== activeRunToken) {
          return { kind: 'ignored' };
        }

        set({
          status: 'cooldown',
          problem: null,
          attempts: updatedSession.attempts,
          cooldownUntil: updatedSession.cooldownUntil,
        });
        return {
          kind: 'cooldown',
          attempts: updatedSession.attempts,
          cooldownUntil: updatedSession.cooldownUntil,
        };
      }

      set({
        attempts: updatedSession.attempts,
        cooldownUntil: null,
      });
      return { kind: 'retry', attempts: updatedSession.attempts };
    } finally {
      isSubmitting = false;
    }
  },

  /**
   * Generate the next math problem after a wrong-answer retry flash.
   */
  advanceToNextProblem: () => {
    const { status } = get();
    if (status !== 'challenging') return;
    const difficulty = useSettingsStore.getState().settings.difficulty;
    set({ problem: generateMathProblem(difficulty) });
  },

  /**
   * Recover automatically when an active Cooldown expires on-screen.
   * Returns true if recovered into a fresh challenge.
   */
  checkCooldownExpiry: async (now: number = Date.now()): Promise<boolean> => {
    const { status, appId, cooldownUntil } = get();
    if (
      status !== 'cooldown' ||
      !appId ||
      cooldownUntil === null ||
      cooldownUntil > now
    ) {
      return false;
    }

    const token = activeRunToken;
    await deletePersistedSession(appId);
    if (token !== activeRunToken) return false;

    const difficulty = useSettingsStore.getState().settings.difficulty;
    set({
      status: 'challenging',
      problem: generateMathProblem(difficulty),
      attempts: 0,
      cooldownUntil: null,
    });
    return true;
  },

  /**
   * Abandon the active challenge (exit button, hardware back, or unmount).
   * Idempotently credits Resisted Block time saved if the user did not unlock.
   */
  abandonChallenge: async () => {
    activeRunToken += 1;
    await awardResistedTimeSavedIfEligible();
    internalFlags = { ...EMPTY_FLAGS };
    set({
      status: 'idle',
      appId: null,
      problem: null,
      attempts: 0,
      cooldownUntil: null,
    });
  },

  /**
   * Remove persisted challenge session for an app (e.g. when the app is deleted).
   */
  clearAppSession: async (appId: string) => {
    await deletePersistedSession(appId);
    if (get().appId === appId) {
      activeRunToken += 1;
      internalFlags = { ...EMPTY_FLAGS };
      set({
        status: 'idle',
        appId: null,
        problem: null,
        attempts: 0,
        cooldownUntil: null,
      });
    }
  },
}));
