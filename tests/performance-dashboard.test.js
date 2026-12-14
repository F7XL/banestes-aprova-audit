import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPerformanceDashboard } from '../src/lib/performance-dashboard.js';

const now = Date.parse('2026-12-14T12:00:00.000Z');
const subjects = [
  { id: 's1', name: 'Português', weight: 1, exam_block: 'general' },
  { id: 's2', name: 'Bancários', weight: 2, exam_block: 'specific' },
];
const topics = [
  { id: 't1', subject_id: 's1', title: 'Crase' },
  { id: 't2', subject_id: 's2', title: 'Crédito' },
];
const questions = [
  { id: 'q1', topic_id: 't1' },
  { id: 'q2', topic_id: 't2' },
];
const attempts = [
  { question_id: 'q1', is_correct: true, attempted_at: '2026-12-14T10:00:00.000Z' },
  { question_id: 'q1', is_correct: false, attempted_at: '2026-12-13T10:00:00.000Z' },
  { question_id: 'q2', is_correct: false, attempted_at: '2026-12-12T10:00:00.000Z' },
  { question_id: 'q2', is_correct: false, attempted_at: '2026-12-11T10:00:00.000Z' },
  { question_id: 'q1', is_correct: false, attempted_at: '2026-08-01T10:00:00.000Z' },
];

test('calculates recent overall and per-subject accuracy, excluding old attempts', () => {
  const result = buildPerformanceDashboard({ subjects, topics, questions, attempts, now });
  assert.deepEqual(result.overall, { total: 4, correct: 1, accuracy: 25 });
  assert.equal(result.subjects.find((row) => row.subjectId === 's2').accuracy, 0);
  assert.equal(result.subjects.find((row) => row.subjectId === 's2').weight, 2);
});

test('ranks repeated errors by topic and builds six weekly buckets', () => {
  const result = buildPerformanceDashboard({ subjects, topics, questions, attempts, now });
  assert.equal(result.topicErrors[0].title, 'Crédito');
  assert.equal(result.topicErrors[0].errors, 2);
  assert.equal(result.weekly.length, 6);
  assert.equal(result.weekly.reduce((sum, row) => sum + row.total, 0), 4);
});

test('converts mock results and recorded sessions into dashboard metrics', () => {
  const result = buildPerformanceDashboard({
    subjects, topics, questions, attempts: [],
    mockHistory: [{ date: '2026-12-13T10:00:00.000Z', weighted: 7, earnedWeight: 77, maxWeight: 110 }],
    sessions: [{ started_at: '2026-12-13T09:00:00.000Z', duration_seconds: 3600, session_type: 'study' }],
    now,
  });
  assert.equal(result.mockTrend[0].earnedWeight, 77);
  assert.equal(result.mockTrend[0].accuracy, 70);
  assert.equal(result.study.minutes, 60);
  assert.equal(result.study.sessionTypes.study, 1);
});

test('handles an empty history without inventing a score', () => {
  const result = buildPerformanceDashboard({ now });
  assert.equal(result.overall.accuracy, null);
  assert.equal(result.subjects.length, 0);
  assert.equal(result.mockTrend.length, 0);
});
