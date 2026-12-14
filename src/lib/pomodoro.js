export const POMODORO_DURATIONS = Object.freeze({ focus: 25 * 60 * 1000, short: 5 * 60 * 1000, long: 15 * 60 * 1000 });
export const POMODORO_STORAGE_VERSION = 2;
const PHASES = new Set(Object.keys(POMODORO_DURATIONS));

export function createPomodoroState() {
  return { version: POMODORO_STORAGE_VERSION, phase: 'focus', remainingMs: POMODORO_DURATIONS.focus, running: false, endsAt: null, focusStartedAt: null, cycles: 0 };
}

export function normalizePomodoroState(value, now = Date.now()) {
  if (!value || value.version !== POMODORO_STORAGE_VERSION || !PHASES.has(value.phase)) return createPomodoroState();
  const duration = POMODORO_DURATIONS[value.phase];
  const rawRemaining = Number(value.remainingMs);
  if (!Number.isFinite(rawRemaining) || rawRemaining < 0 || rawRemaining > duration) return createPomodoroState();
  const cycles = Number.isSafeInteger(value.cycles) && value.cycles >= 0 ? value.cycles : 0;
  if (value.running) {
    const endsAt = Number(value.endsAt);
    if (!Number.isFinite(endsAt) || endsAt <= now) {
      return { version: POMODORO_STORAGE_VERSION, phase: value.phase, remainingMs: 0, running: true, endsAt: now, focusStartedAt: value.focusStartedAt || null, cycles };
    }
    return { version: POMODORO_STORAGE_VERSION, phase: value.phase, remainingMs: Math.min(duration, Math.max(0, endsAt - now)), running: true, endsAt, focusStartedAt: value.focusStartedAt || null, cycles };
  }
  return { version: POMODORO_STORAGE_VERSION, phase: value.phase, remainingMs: rawRemaining, running: false, endsAt: null, focusStartedAt: value.focusStartedAt || null, cycles };
}

export function getPomodoroRemainingMs(state, now = Date.now()) {
  if (state.running && Number.isFinite(Number(state.endsAt))) return Math.max(0, Number(state.endsAt) - now);
  return Math.max(0, Number(state.remainingMs) || 0);
}

export function formatPomodoroTime(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

export function isPomodoroSession(row) {
  if (!row) return false;
  if (row.session_type === 'pomodoro_focus') return true;
  if (row.session_type !== 'study') return false;
  try { return JSON.parse(row.notes || '{}').source === 'pomodoro'; } catch { return false; }
}

export function getDailyFocusMinutes(sessions = [], localSessions = [], now = Date.now()) {
  const dateKey = new Date(now).toLocaleDateString('en-CA');
  const cloud = sessions.filter((row) => isPomodoroSession(row) && row.started_at && new Date(row.started_at).toLocaleDateString('en-CA') === dateKey)
    .reduce((sum, row) => sum + Math.max(0, Number(row.duration_seconds) || 0), 0) / 60;
  const unsynced = localSessions.filter((row) => !row.synced && row.date && new Date(row.date).toLocaleDateString('en-CA') === dateKey)
    .reduce((sum, row) => sum + Math.max(0, Number(row.minutes) || 0), 0);
  return Math.round(cloud + unsynced);
}
