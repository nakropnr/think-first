import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCountdown,
  formatDuration,
  getMillisRemaining,
  isActive,
  getLocalDateString,
  getRecentLocalDates,
  getShortWeekdayLabel,
  calculateCurrentStreak,
  formatMinutesOfDay,
  isWithinSchedule,
} from '@/src/services/time.service';

test('formatCountdown formats remaining milliseconds accurately', () => {
  assert.equal(formatCountdown(0), '0:00');
  assert.equal(formatCountdown(-500), '0:00');
  assert.equal(formatCountdown(47_000), '0:47');
  assert.equal(formatCountdown(332_000), '5:32');
  assert.equal(formatCountdown(500), '0:01'); // rounds up partial seconds
});

test('formatDuration formats minutes and hours cleanly', () => {
  assert.equal(formatDuration(5), '5 min');
  assert.equal(formatDuration(60), '1 hr');
  assert.equal(formatDuration(90), '1 hr 30 min');
  assert.equal(formatDuration(120), '2 hrs');
});

test('getMillisRemaining and isActive reflect future vs expired timestamps', () => {
  assert.equal(getMillisRemaining(null), 0);
  assert.equal(isActive(null), false);

  const past = Date.now() - 5_000;
  assert.equal(getMillisRemaining(past), 0);
  assert.equal(isActive(past), false);

  const future = Date.now() + 30_000;
  assert.ok(getMillisRemaining(future) > 0);
  assert.equal(isActive(future), true);
});

test('getLocalDateString uses local calendar components rather than UTC', () => {
  // Construct a Date using local calendar year/month/day at 00:30 AM local time
  const localEarlyMorning = new Date(2026, 11, 2, 0, 30, 0);
  assert.equal(getLocalDateString(localEarlyMorning), '2026-12-02');

  const singleDigits = new Date(2026, 0, 5, 23, 59, 0);
  assert.equal(getLocalDateString(singleDigits), '2026-01-05');
});

test('getRecentLocalDates and getShortWeekdayLabel handle month/year boundaries cleanly', () => {
  // 2026-01-02 is a Friday
  const ref = new Date(2026, 0, 2, 10, 0, 0);
  const dates = getRecentLocalDates(4, ref);
  assert.deepEqual(dates, ['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02']);
  assert.equal(getShortWeekdayLabel('2026-01-02'), 'Fri');
  assert.equal(getShortWeekdayLabel('2026-01-01'), 'Thu');
});

test('calculateCurrentStreak counts consecutive days and preserves streak until end of today', () => {
  const ref = new Date(2026, 5, 10, 14, 0, 0); // 2026-06-10

  // Active today + yesterday + 2 days ago = 3
  assert.equal(
    calculateCurrentStreak(
      [
        { date: '2026-06-08', blocks: 2, timeSavedMinutes: 3 },
        { date: '2026-06-09', blocks: 1, timeSavedMinutes: 3 },
        { date: '2026-06-10', blocks: 4, timeSavedMinutes: 6 },
      ],
      ref
    ),
    3
  );

  // Today not active yet, yesterday + day before active = 2
  assert.equal(
    calculateCurrentStreak(
      [
        { date: '2026-06-08', blocks: 2, timeSavedMinutes: 3 },
        { date: '2026-06-09', blocks: 1, timeSavedMinutes: 3 },
      ],
      ref
    ),
    2
  );

  // Gap yesterday breaks streak -> 0
  assert.equal(
    calculateCurrentStreak(
      [{ date: '2026-06-08', blocks: 5, timeSavedMinutes: 9 }],
      ref
    ),
    0
  );
});

test('formatMinutesOfDay and isWithinSchedule handle daytime and overnight windows', () => {
  assert.equal(formatMinutesOfDay(0), '12:00 AM');
  assert.equal(formatMinutesOfDay(9 * 60), '9:00 AM');
  assert.equal(formatMinutesOfDay(12 * 60), '12:00 PM');
  assert.equal(formatMinutesOfDay(17 * 60), '5:00 PM');
  assert.equal(formatMinutesOfDay(23 * 60), '11:00 PM');

  // Disabled schedule is always active
  assert.equal(
    isWithinSchedule(
      { enabled: false, startMinutes: 9 * 60, endMinutes: 17 * 60 },
      new Date(2026, 5, 10, 2, 0, 0)
    ),
    true
  );

  // Daytime window 09:00 -> 17:00
  const daytime = { enabled: true, startMinutes: 9 * 60, endMinutes: 17 * 60 };
  assert.equal(isWithinSchedule(daytime, new Date(2026, 5, 10, 8, 59)), false);
  assert.equal(isWithinSchedule(daytime, new Date(2026, 5, 10, 9, 0)), true);
  assert.equal(isWithinSchedule(daytime, new Date(2026, 5, 10, 16, 59)), true);
  assert.equal(isWithinSchedule(daytime, new Date(2026, 5, 10, 17, 0)), false);

  // Overnight window 22:00 -> 07:00
  const overnight = { enabled: true, startMinutes: 22 * 60, endMinutes: 7 * 60 };
  assert.equal(isWithinSchedule(overnight, new Date(2026, 5, 10, 21, 59)), false);
  assert.equal(isWithinSchedule(overnight, new Date(2026, 5, 10, 22, 0)), true);
  assert.equal(isWithinSchedule(overnight, new Date(2026, 5, 10, 2, 30)), true);
  assert.equal(isWithinSchedule(overnight, new Date(2026, 5, 10, 7, 0)), false);
});
