import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readStoredJson,
  writeStoredJson,
  calculateWeightedScore,
  buildMockErrorEntries,
  isValidMockDraft,
} from '../src/lib/study-utils.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}

test('reads valid JSON and returns fallback for missing or malformed values', () => {
  const storage = memoryStorage({ ok: '{"value":3}', broken: '{' });
  assert.deepEqual(readStoredJson(storage, 'ok', {}), { value: 3 });
  assert.deepEqual(readStoredJson(storage, 'missing', []), []);
  assert.deepEqual(readStoredJson(storage, 'broken', null), null);
});

test('writes JSON safely and reports storage failures', () => {
  const storage = memoryStorage();
  assert.equal(writeStoredJson(storage, 'progress', { topic: true }), true);
  assert.deepEqual(readStoredJson(storage, 'progress', {}), { topic: true });
  assert.equal(writeStoredJson({ setItem() { throw new Error('quota'); } }, 'x', {}), false);
});

test('calculates general and specific weights correctly', () => {
  const questions = [
    { correct: 1, weight: 1 },
    { correct: 0, weight: 2 },
    { correct: 2, weight: 2 },
  ];
  const result = calculateWeightedScore(questions, { 0: 1, 1: 1, 2: 2 });
  assert.deepEqual(result, {
    correct: 2,
    total: 3,
    earnedWeight: 3,
    maxWeight: 5,
    score: 6,
  });
});

test('returns zero for an empty or zero-weight exam', () => {
  assert.equal(calculateWeightedScore([], {}).score, 0);
  assert.equal(calculateWeightedScore([{ correct: 0, weight: 0 }], { 0: 0 }).score, 0);
});

test('builds error entries only for incorrect or unanswered questions', () => {
  const questions = [
    { text: 'Q1', options: ['a', 'b'], correct: 1, explanation: 'why', topicTitle: 'T', subjectName: 'S' },
    { text: 'Q2', options: ['c', 'd'], correct: 0, explanation: 'because', topicTitle: 'T2', subjectName: 'S2' },
  ];
  const errors = buildMockErrorEntries(questions, { 0: 1 }, '2026-12-13T00:00:00.000Z');
  assert.equal(errors.length, 1);
  assert.equal(errors[0].question, 'Q2');
  assert.equal(errors[0].correctAnswer, 'c');
  assert.equal(errors[0].chosenAnswer, undefined);
  assert.equal(errors[0].date, '2026-12-13T00:00:00.000Z');
});

test('accepts only a 70-question draft with an answer map', () => {
  assert.equal(isValidMockDraft({ questions: Array(70).fill({}), answers: {} }), true);
  assert.equal(isValidMockDraft({ questions: [], answers: {} }), false);
  assert.equal(isValidMockDraft({ questions: Array(70).fill({}), answers: [] }), false);
});
