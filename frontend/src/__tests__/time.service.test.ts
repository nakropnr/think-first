import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCountdown,
  getLocalDateString,
  getRecentLocalDates,
  getShortWeekdayLabel,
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

test('getLocalDateString uses local calendar components rather than UTC', () => {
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
