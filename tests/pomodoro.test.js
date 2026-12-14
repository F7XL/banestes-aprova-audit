import test from 'node:test';
import assert from 'node:assert/strict';
import { createPomodoroState, normalizePomodoroState, getPomodoroRemainingMs, formatPomodoroTime, getDailyFocusMinutes, POMODORO_DURATIONS } from '../src/lib/pomodoro.js';

test('starts with a 25-minute focus block in milliseconds', () => {
  const state = createPomodoroState();
  assert.equal(state.remainingMs, 1_500_000);
  assert.equal(state.version, 2);
});

test('rejects stale, malformed, negative and out-of-range persisted states', () => {
  assert.equal(normalizePomodoroState({ phase: 'focus', remainingMs: 0.2 }).remainingMs, 1_500_000);
  assert.equal(normalizePomodoroState({ version: 2, phase: 'focus', remainingMs: -1 }).remainingMs, 1_500_000);
  assert.equal(normalizePomodoroState({ version: 2, phase: 'focus', remainingMs: POMODORO_DURATIONS.focus + 1 }).remainingMs, 1_500_000);
});

test('derives remaining time from the absolute end timestamp after reload', () => {
  const state = normalizePomodoroState({ version: 2, phase: 'focus', remainingMs: 1_500_000, running: true, endsAt: 50_000, cycles: 0 }, 20_000);
  assert.equal(getPomodoroRemainingMs(state, 30_000), 20_000);
});

test('formats sub-minute time without decimal-minute drift', () => {
  assert.equal(formatPomodoroTime(12_000), '00:12');
  assert.equal(formatPomodoroTime(0), '00:00');
  assert.equal(formatPomodoroTime(60_000), '01:00');
});

test('counts synced and unsynced focus sessions for the current day only', () => {
  const now = new Date('2026-12-14T15:00:00.000Z').getTime();
  const sessions = [{ session_type: 'pomodoro_focus', started_at: '2026-12-14T10:00:00.000Z', duration_seconds: 1500 }, { session_type: 'simulated_exam', started_at: '2026-12-14T11:00:00.000Z', duration_seconds: 5000 }, { session_type: 'pomodoro_focus', started_at: '2026-12-13T10:00:00.000Z', duration_seconds: 1500 }];
  const local = [{ date: '2026-12-14T12:00:00.000Z', minutes: 25, synced: false }, { date: '2026-12-14T12:30:00.000Z', minutes: 25, synced: true }];
  assert.equal(getDailyFocusMinutes(sessions, local, now), 50);
});


test('recognizes Pomodoro cloud sessions using the existing study session type', async () => {
  const { isPomodoroSession } = await import('../src/lib/pomodoro.js');
  assert.equal(isPomodoroSession({ session_type: 'study', notes: JSON.stringify({ source: 'pomodoro' }) }), true);
  assert.equal(isPomodoroSession({ session_type: 'study', notes: JSON.stringify({ source: 'manual' }) }), false);
  assert.equal(isPomodoroSession({ session_type: 'pomodoro_focus', notes: '{}' }), true);
  assert.equal(isPomodoroSession({ session_type: 'simulated_exam', notes: JSON.stringify({ source: 'pomodoro' }) }), false);
});

test('counts Pomodoro focus stored as study sessions by source metadata', () => {
  const now = new Date('2026-12-14T15:00:00.000Z').getTime();
  const sessions = [
    { session_type: 'study', started_at: '2026-12-14T10:00:00.000Z', duration_seconds: 1500, notes: JSON.stringify({ source: 'pomodoro' }) },
    { session_type: 'study', started_at: '2026-12-14T11:00:00.000Z', duration_seconds: 3600, notes: JSON.stringify({ source: 'manual' }) },
    { session_type: 'simulated_exam', started_at: '2026-12-14T12:00:00.000Z', duration_seconds: 5000, notes: JSON.stringify({ source: 'pomodoro' }) }
  ];
  assert.equal(getDailyFocusMinutes(sessions, [], now), 25);
});
