const DAY_MS = 24 * 60 * 60 * 1000;

export function summarizeTopicPerformance({ topics, subjects, questions, attempts, completed = {}, now = Date.now(), limit = 8 }) {
  const questionTopics = new Map(questions.map((question) => [question.id, question.topic_id]));
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const byTopic = new Map();
  const cutoff = now - 90 * DAY_MS;

  for (const attempt of attempts) {
    const topicId = questionTopics.get(attempt.question_id);
    if (!topicId) continue;
    const timestamp = Date.parse(attempt.attempted_at);
    if (Number.isFinite(timestamp) && timestamp < cutoff) continue;
    const current = byTopic.get(topicId) || { total: 0, correct: 0, lastAttemptAt: null };
    current.total += 1;
    if (attempt.is_correct === true) current.correct += 1;
    if (!current.lastAttemptAt || timestamp > Date.parse(current.lastAttemptAt)) current.lastAttemptAt = attempt.attempted_at;
    byTopic.set(topicId, current);
  }

  const ranked = topics.map((topic) => {
    const performance = byTopic.get(topic.id) || { total: 0, correct: 0, lastAttemptAt: null };
    const subject = subjectById.get(topic.subject_id);
    const accuracy = performance.total ? Math.round((performance.correct / performance.total) * 100) : null;
    const weight = Number(subject?.weight) === 2 ? 2 : 1;
    const isCompleted = Boolean(completed[topic.id]);
    let category;
    let priority;
    let reason;

    if (performance.total >= 2 && accuracy < 70) {
      category = 'weak';
      priority = 100 - accuracy + Math.min(performance.total, 10) * 1.5 + weight * 3;
      reason = `Aproveitamento de ${accuracy}% em ${performance.total} tentativas recentes.`;
    } else if (performance.total > 0 && accuracy < 85) {
      category = 'reinforce';
      priority = 55 - accuracy * 0.25 + weight * 4;
      reason = `Reforce o assunto: ${accuracy}% de acertos em ${performance.total} tentativas.`;
    } else if (!isCompleted && performance.total === 0) {
      category = 'new';
      priority = 35 + weight * 4;
      reason = 'Tópico ainda não concluído e sem tentativas registradas.';
    } else if (performance.total === 0) {
      category = 'new';
      priority = 20 + weight * 3;
      reason = 'Tópico concluído, mas ainda sem histórico de questões.';
    } else {
      category = 'maintain';
      priority = 12 + weight * 2;
      reason = `Bom aproveitamento: ${accuracy}% de acertos. Faça revisão espaçada.`;
    }

    return {
      topicId: topic.id,
      topicTitle: topic.title,
      subjectId: topic.subject_id,
      subjectName: subject?.name || 'Disciplina',
      examBlock: subject?.exam_block || 'general',
      weight,
      total: performance.total,
      correct: performance.correct,
      accuracy,
      category,
      priority,
      reason,
      completed: isCompleted,
      lastAttemptAt: performance.lastAttemptAt,
    };
  });

  const categoryOrder = { weak: 0, reinforce: 1, new: 2, maintain: 3 };
  return ranked
    .filter((item) => item.category !== 'maintain' || item.accuracy < 100)
    .sort((a, b) => b.priority - a.priority || categoryOrder[a.category] - categoryOrder[b.category] || a.topicTitle.localeCompare(b.topicTitle))
    .slice(0, limit);
}
