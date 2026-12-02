import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCountdown,
  formatDuration,
  getMillisRemaining,
  isActive,
  getLocalDateString,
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
