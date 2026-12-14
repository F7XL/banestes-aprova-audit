const DAY_MS = 24 * 60 * 60 * 1000;

function startOfWeek(timestamp) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}

export function buildPerformanceDashboard({ subjects = [], topics = [], questions = [], attempts = [], mockHistory = [], sessions = [], now = Date.now() }) {
  const questionById = new Map(questions.map((question) => [question.id, question]));
  const topicById = new Map(topics.map((topic) => [topic.id, topic]));
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const cutoff = now - 42 * DAY_MS;
  const recentAttempts = attempts.filter((attempt) => {
    const time = Date.parse(attempt.attempted_at);
    return Number.isFinite(time) && time >= cutoff && time <= now;
  });

  const overall = { total: recentAttempts.length, correct: recentAttempts.filter((item) => item.is_correct).length };
  overall.accuracy = overall.total ? Math.round(overall.correct / overall.total * 100) : null;

  const bySubject = new Map();
  const byTopic = new Map();
  const weekly = new Map();
  for (const attempt of recentAttempts) {
    const question = questionById.get(attempt.question_id);
    const topic = question && topicById.get(question.topic_id);
    const subject = topic && subjectById.get(topic.subject_id);
    if (!subject) continue;
    const subjectRow = bySubject.get(subject.id) || { subjectId: subject.id, name: subject.name, block: subject.exam_block, weight: Number(subject.weight) === 2 ? 2 : 1, total: 0, correct: 0 };
    subjectRow.total += 1;
    if (attempt.is_correct) subjectRow.correct += 1;
    bySubject.set(subject.id, subjectRow);

    const topicRow = byTopic.get(topic.id) || { topicId: topic.id, title: topic.title, subjectName: subject.name, total: 0, correct: 0 };
    topicRow.total += 1;
    if (attempt.is_correct) topicRow.correct += 1;
    byTopic.set(topic.id, topicRow);

    const week = startOfWeek(Date.parse(attempt.attempted_at));
    const key = week.toISOString().slice(0, 10);
    const weekRow = weekly.get(key) || { week: key, total: 0, correct: 0 };
    weekRow.total += 1;
    if (attempt.is_correct) weekRow.correct += 1;
    weekly.set(key, weekRow);
  }

  const subjectsPerformance = [...bySubject.values()].map((row) => ({ ...row, accuracy: Math.round(row.correct / row.total * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
  const topicErrors = [...byTopic.values()].filter((row) => row.total >= 2 && row.correct < row.total)
    .map((row) => ({ ...row, errors: row.total - row.correct, errorRate: Math.round((row.total - row.correct) / row.total * 100) }))
    .sort((a, b) => b.errors - a.errors || b.errorRate - a.errorRate).slice(0, 5);

  const currentWeek = startOfWeek(now);
  const weeklyPerformance = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(currentWeek.getTime() - offset * 7 * 24 * 60 * 60 * 1000);
    const key = date.toISOString().slice(0, 10);
    const row = weekly.get(key) || { week: key, total: 0, correct: 0 };
    weeklyPerformance.push({ ...row, accuracy: row.total ? Math.round(row.correct / row.total * 100) : null });
  }

  const mockTrend = mockHistory.filter((item) => Number.isFinite(Number(item.weighted)) && Number(item.maxWeight) > 0 && Number.isFinite(Date.parse(item.date)))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(-8)
    .map((item) => {
      // weighted is the normalized score on a 0–10 scale; earnedWeight is the raw weighted points.
      // Older history records also stored earnedWeight, but this fallback preserves records without it.
      const earnedWeight = Number.isFinite(Number(item.earnedWeight))
        ? Number(item.earnedWeight)
        : Number(item.weighted) * Number(item.maxWeight) / 10;
      return {
        date: item.date,
        earnedWeight,
        maxWeight: Number(item.maxWeight),
        score: Number(item.weighted),
        accuracy: Math.round(earnedWeight / Number(item.maxWeight) * 100),
      };
    });

  const recentSessions = sessions.filter((item) => {
    const time = Date.parse(item.started_at);
    return Number.isFinite(time) && time >= cutoff && time <= now;
  });
  const studySeconds = recentSessions.reduce((sum, item) => sum + Math.max(0, Number(item.duration_seconds) || 0), 0);
  const sessionTypes = recentSessions.reduce((acc, item) => {
    acc[item.session_type] = (acc[item.session_type] || 0) + 1;
    return acc;
  }, {});

  return {
    overall,
    subjects: subjectsPerformance,
    topicErrors,
    weekly: weeklyPerformance,
    mockTrend,
    study: { sessions: recentSessions.length, seconds: studySeconds, minutes: Math.round(studySeconds / 60), sessionTypes },
    hasAttemptData: recentAttempts.length > 0,
  };
}
