/**
 * Time Formatting Service
 * 
 * Helper functions to format time values for display.
 */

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
 * Format minutes into human-readable string
 * 
 * @param minutes - Number of minutes
 * @returns "5 min", "1 hr 30 min", "2 hrs"
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  
  if (remainingMinutes === 0) {
    return `${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
  }
  
  return `${hours} ${hours === 1 ? 'hr' : 'hrs'} ${remainingMinutes} min`;
}

/**
 * Get remaining milliseconds from a timestamp
 * 
 * @param timestamp - Target timestamp
 * @returns Milliseconds remaining (0 if past)
 */
export function getMillisRemaining(timestamp: number | null): number {
  if (!timestamp) return 0;
  const remaining = timestamp - Date.now();
  return Math.max(0, remaining);
}

/**
 * Check if a timestamp is still active (in the future)
 */
export function isActive(timestamp: number | null): boolean {
  if (!timestamp) return false;
  return timestamp > Date.now();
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
