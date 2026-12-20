/**
 * Challenge Session Service
 * 
 * Manages the state of challenge sessions per app:
 * - Track failed attempts
 * - Trigger cooldown when max attempts reached
 * - Reset on successful unlock
 */

import { ChallengeSession } from '@/src/types';
import { StorageService } from './storage.service';

/**
 * Get the session for a specific app.
 * Automatically clears sessions whose cooldown has already expired so
 * the user starts with fresh attempts after waiting out a cooldown.
 */
export async function getSession(appId: string): Promise<ChallengeSession | null> {
  const sessions = await StorageService.getChallengeSessions();
  const session = sessions[appId];
  if (!session) return null;

  if (session.cooldownUntil !== null && session.cooldownUntil <= Date.now()) {
    delete sessions[appId];
    await StorageService.setChallengeSessions(sessions);
    return null;
  }

  return session;
}

/**
 * Update or create a session for an app
 */
export async function updateSession(session: ChallengeSession): Promise<void> {
  const sessions = await StorageService.getChallengeSessions();
  sessions[session.appId] = session;
  await StorageService.setChallengeSessions(sessions);
}

/**
 * Record a failed attempt for an app
 * Returns updated session with new attempt count
 */
export async function recordFailedAttempt(
  appId: string,
  maxAttempts: number,
  cooldownMinutes: number
): Promise<ChallengeSession> {
  const now = Date.now();
  const existing = await getSession(appId);

  // Do not extend or overwrite an already-active cooldown
  if (existing?.cooldownUntil && existing.cooldownUntil > now) {
    return existing;
  }

  const attempts = (existing?.attempts || 0) + 1;

  const session: ChallengeSession = {
    appId,
    attempts,
    // If reached max attempts, set cooldown
    cooldownUntil:
      attempts >= maxAttempts
        ? now + cooldownMinutes * 60 * 1000
        : null,
    lastAttempt: now,
  };

  await updateSession(session);
  return session;
}

/**
 * Reset a session (after successful unlock or timeout)
 */
export async function resetSession(appId: string): Promise<void> {
  const sessions = await StorageService.getChallengeSessions();
  delete sessions[appId];
  await StorageService.setChallengeSessions(sessions);
}

/**
 * Check if an app is currently in cooldown
 */
export async function isInCooldown(appId: string): Promise<boolean> {
  const session = await getSession(appId);
  if (!session || !session.cooldownUntil) return false;
  return session.cooldownUntil > Date.now();
}
