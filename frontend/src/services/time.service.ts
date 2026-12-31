/**
 * Time Formatting & Schedule Window Utilities
 *
 * Pure date/time formatting and local-timezone helpers.
 */

import type { ProtectionSchedule } from '@/src/types';

/**
 * Format milliseconds remaining into "MM:SS" format
 *
 * @param ms - Milliseconds remaining
 * @returns Formatted string like "05:32" or "0:47"
 */
export function formatCountdown(ms: number): string {
  if (ms <= 0) return '0:00';

  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Format a Date as YYYY-MM-DD in the user's local timezone
 * (avoids UTC midnight drift from toISOString)
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Return local YYYY-MM-DD strings for the last `days` calendar days
 * in chronological order (oldest first, ending with referenceDate).
 */
export function getRecentLocalDates(
  days: number,
  referenceDate: Date = new Date()
): string[] {
  const result: string[] = [];
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const day = referenceDate.getDate();

  for (let offset = days - 1; offset >= 0; offset--) {
    result.push(getLocalDateString(new Date(year, month, day - offset)));
  }
  return result;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Convert a local YYYY-MM-DD string into a short weekday label (e.g. "Mon").
 */
export function getShortWeekdayLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return '';
  const date = new Date(y, m - 1, d);
  return WEEKDAY_LABELS[date.getDay()] ?? '';
}

/**
 * Format minutes since midnight (0..1439) into a 12-hour clock label (e.g. "9:00 AM").
 */
export function formatMinutesOfDay(minutesSinceMidnight: number): string {
  const normalized = ((Math.floor(minutesSinceMidnight) % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${period}`;
}

/**
 * Check whether the current local time falls inside a ProtectionSchedule.
 * Returns true if the schedule is disabled (24/7 protection).
 * Supports both daytime (e.g. 09:00–17:00) and overnight (e.g. 22:00–07:00) windows.
 */
export function isWithinSchedule(
  schedule: ProtectionSchedule,
  date: Date = new Date()
): boolean {
  if (!schedule.enabled) return true;

  const start = ((schedule.startMinutes % 1440) + 1440) % 1440;
  const end = ((schedule.endMinutes % 1440) + 1440) % 1440;
  if (start === end) return true; // 24-hour window

  const currentMinutes = date.getHours() * 60 + date.getMinutes();

  if (start < end) {
    return currentMinutes >= start && currentMinutes < end;
  }
  // Overnight window (e.g. 22:00 -> 07:00)
  return currentMinutes >= start || currentMinutes < end;
}
