// "Your year in openGym" on the server (wrapped.ts): when the December push is due, who is owed
// it, and what it says. The rules only; server-wrapped-push.test.js runs them in a real server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { wrappedPushYear, wrappedSummary, wrappedPushOwed, wrappedPush, WRAPPED_HOUR } from '../wrapped.ts';

const API = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('due on Dec 1 from 18:00 to the end of the day, server time, and never else', () => {
  assert.equal(WRAPPED_HOUR, 18);
  assert.equal(wrappedPushYear(new Date(2026, 11, 1, 17, 59)), null);
  assert.equal(wrappedPushYear(new Date(2026, 11, 1, 18, 0)), 2026);
  assert.equal(wrappedPushYear(new Date(2026, 11, 1, 23, 59)), 2026);
  assert.equal(wrappedPushYear(new Date(2026, 11, 2, 18, 0)), null);
  assert.equal(wrappedPushYear(new Date(2026, 10, 30, 20, 0)), null);
  assert.equal(wrappedPushYear(new Date(NaN)), null);
  assert.equal(wrappedPushYear('2026-12-01'), null);
});

test('the summary is a few small facts whatever the state holds', () => {
  const workouts = Array.from({ length: 5000 }, (_, i) => ({ d: `${2000 + (i % 30)}-06-01` }));
  const sum = wrappedSummary({ workouts: [...workouts, { d: 'x'.repeat(1e5) }, null, { d: 7 }], wrapped: { opened: Array(1e4).fill(1) }, lang: 'x'.repeat(500) });
  assert.deepEqual(sum, { notify: true, years: [2029, 2028, 2027] });
  assert.ok(JSON.stringify(sum).length < 100);
  assert.deepEqual(wrappedSummary(null), { notify: true, years: [] });
  // Settings → Modules: Motivation off is the push off too; on or unset keeps it.
  assert.equal(wrappedSummary({ modules: { motivation: false } }).notify, false);
  assert.equal(wrappedSummary({ modules: { motivation: true } }).notify, true);
  assert.equal(wrappedSummary({ wrappedNotify: false }).notify, false);
});

test('owed once per user and year, with a workout that year, not switched off', () => {
  const sum = (over?: Record<string, unknown>) => ({ notify: true, years: [2026, 2025], ...over });
  const user = (over?: Record<string, unknown>) => ({ id: 'u', ...over });
  assert.equal(wrappedPushOwed(user(), sum(), 2026), true);
  assert.equal(wrappedPushOwed(user({ wrappedPush: 2026 }), sum(), 2026), false, 'already sent this year');
  assert.equal(wrappedPushOwed(user({ wrappedPush: 2025 }), sum(), 2026), true, 'last year does not count');
  assert.equal(wrappedPushOwed(user(), sum({ notify: false }), 2026), false, 'switched off');
  assert.equal(wrappedPushOwed(user(), sum({ years: [2025] }), 2026), false, 'nothing logged this year');
  assert.equal(wrappedPushOwed(user({ disabled: true }), sum(), 2026), false);
  assert.equal(wrappedPushOwed(user(), null, 2026), false);
  assert.equal(wrappedPushOwed(user(), sum(), null), false);
});

test('the push is fixed words and the year: nothing from the profile rides along', () => {
  assert.deepEqual(wrappedPush(2026), { title: 'Your 2026 in RepLedger is ready 🎉', body: 'Workouts, records and one very honest personality test. Tap to see your year.', tag: 'wrapped' });
});
