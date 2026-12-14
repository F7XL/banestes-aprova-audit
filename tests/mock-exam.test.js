import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXAM_BLUEPRINT,
  buildMockExam,
  validateExamComposition,
  calculateSubjectBreakdown,
  formatExamTime,
  remainingExamSeconds,
  buildQuestionAttemptRows,
} from '../src/lib/mock-exam.js';

const subjects = EXAM_BLUEPRINT.map((item, index) => ({
  id: `subject-${index}`,
  name: item.name,
  exam_block: item.block,
  weight: item.weight,
}));
const topics = subjects.flatMap((subject, index) =>
  Array.from({ length: 4 }, (_, topicIndex) => ({
    id: `topic-${index}-${topicIndex}`,
    subject_id: subject.id,
    title: `Tópico ${topicIndex}`,
    is_published: true,
  }))
);
const questions = topics.flatMap((topic, index) =>
  Array.from({ length: 4 }, (_, questionIndex) => ({
    id: `00000000-0000-4000-8000-${String(index * 4 + questionIndex + 1).padStart(12, '0')}`,
    topic_id: topic.id,
    prompt: `Questão ${index}-${questionIndex}`,
    options: ['A', 'B', 'C', 'D', 'E'],
    correct_option: 'A',
    explanation: 'Explicação da questão.',
    difficulty: 'medium',
  }))
);

test('builds the exact 70-question blueprint with correct blocks and weights', () => {
  const result = buildMockExam({ subjects, topics, topicQuestions: questions, getQuiz: () => [], random: () => 0.37 });
  assert.equal(result.error, null);
  assert.equal(result.questions.length, 70);
  assert.equal(validateExamComposition(result.questions).valid, true);
  assert.equal(result.questions.filter((q) => q.examBlock === 'general').length, 30);
  assert.equal(result.questions.filter((q) => q.examBlock === 'specific').length, 40);
  assert.equal(result.questions.reduce((sum, q) => sum + q.weight, 0), 110);
  for (const spec of EXAM_BLUEPRINT) {
    assert.equal(result.questions.filter((q) => q.subjectName === spec.name).length, spec.count);
  }
});

test('rejects missing subjects, incorrect weights and insufficient question pools', () => {
  assert.match(buildMockExam({ subjects: [], topics, topicQuestions: questions, getQuiz: () => [] }).error, /Disciplina não encontrada/);
  const wrong = subjects.map((s) => s.name === EXAM_BLUEPRINT[0].name ? { ...s, weight: 2 } : s);
  assert.match(buildMockExam({ subjects: wrong, topics, topicQuestions: questions, getQuiz: () => [] }).error, /bloco\/peso/);
  const limited = questions.filter((q) => q.topic_id !== 'topic-0-0' && q.topic_id !== 'topic-0-1' && q.topic_id !== 'topic-0-2' && q.topic_id !== 'topic-0-3');
  assert.match(buildMockExam({ subjects, topics, topicQuestions: limited, getQuiz: () => [] }).error, /Questões insuficientes/);
});

test('calculates subject accuracy and weighted contribution', () => {
  const exam = EXAM_BLUEPRINT.flatMap((spec) => Array.from({ length: spec.count }, (_, i) => ({
    subjectName: spec.name, correct: 0, weight: spec.weight,
  })));
  const answers = Object.fromEntries(exam.map((_, i) => [i, 0]));
  answers[0] = 1;
  const rows = calculateSubjectBreakdown(exam, answers);
  assert.equal(rows[0].total, 10);
  assert.equal(rows[0].correct, 9);
  assert.equal(rows[0].accuracy, 90);
  assert.equal(rows[4].maxWeight, 30);
});

test('formats and calculates the four-hour countdown safely', () => {
  assert.equal(formatExamTime(14400), '04:00:00');
  assert.equal(formatExamTime(65), '00:01:05');
  assert.equal(formatExamTime(-1), '00:00:00');
  assert.equal(remainingExamSeconds('2026-12-14T10:00:00.000Z', Date.parse('2026-12-14T10:30:00.000Z')), 12600);
  assert.equal(remainingExamSeconds('invalid', 0), 14400);
});

test('persists attempts only for database UUID question IDs and records unanswered questions', () => {
  const rows = buildQuestionAttemptRows([
    { id: '00000000-0000-4000-8000-000000000001', correct: 2 },
    { id: 'generated-id', correct: 0 },
  ], { 0: 2 }, 'user-id', '2026-12-14T10:00:00.000Z');
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], {
    user_id: 'user-id',
    question_id: '00000000-0000-4000-8000-000000000001',
    selected_option: 'C',
    is_correct: true,
    attempted_at: '2026-12-14T10:00:00.000Z',
  });
});
