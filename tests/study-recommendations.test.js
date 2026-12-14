import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTopicPerformance } from '../src/lib/study-recommendations.js';

const now = Date.parse('2026-12-14T12:00:00.000Z');
const subjects = [
  { id: 's1', name: 'Português', weight: 1, exam_block: 'general' },
  { id: 's2', name: 'Bancários', weight: 2, exam_block: 'specific' },
];
const topics = [
  { id: 't1', subject_id: 's1', title: 'Crase' },
  { id: 't2', subject_id: 's2', title: 'Crédito' },
  { id: 't3', subject_id: 's2', title: 'Risco' },
];
const questions = [
  { id: 'q1', topic_id: 't1' },
  { id: 'q2', topic_id: 't2' },
  { id: 'q3', topic_id: 't3' },
];

test('ranks weak topics ahead of new topics and applies edital weight', () => {
  const attempts = [
    { question_id: 'q1', is_correct: false, attempted_at: '2026-12-13T10:00:00.000Z' },
    { question_id: 'q1', is_correct: false, attempted_at: '2026-12-13T11:00:00.000Z' },
    { question_id: 'q2', is_correct: true, attempted_at: '2026-12-13T10:00:00.000Z' },
    { question_id: 'q2', is_correct: false, attempted_at: '2026-12-13T11:00:00.000Z' },
  ];
  const result = summarizeTopicPerformance({ topics, subjects, questions, attempts, now });
  assert.equal(result[0].topicId, 't1');
  assert.equal(result[0].category, 'weak');
  assert.equal(result[0].accuracy, 0);
  assert.equal(result.find((item) => item.topicId === 't3').category, 'new');
});

test('ignores attempts older than 90 days and unknown question IDs', () => {
  const attempts = [
    { question_id: 'q1', is_correct: false, attempted_at: '2026-08-01T10:00:00.000Z' },
    { question_id: 'unknown', is_correct: false, attempted_at: '2026-12-13T10:00:00.000Z' },
  ];
  const result = summarizeTopicPerformance({ topics, subjects, questions, attempts, now });
  assert.equal(result.find((item) => item.topicId === 't1').total, 0);
  assert.equal(result.find((item) => item.topicId === 't1').category, 'new');
});

test('identifies review topics and respects the requested result limit', () => {
  const attempts = Array.from({ length: 5 }, (_, index) => ({
    question_id: 'q2',
    is_correct: index < 4,
    attempted_at: new Date(now - index * 1000).toISOString(),
  }));
  const result = summarizeTopicPerformance({ topics, subjects, questions, attempts, completed: { t3: true }, now, limit: 3 });
  assert.equal(result.length, 3);
  assert.equal(result.find((item) => item.topicId === 't2').category, 'reinforce');
});
