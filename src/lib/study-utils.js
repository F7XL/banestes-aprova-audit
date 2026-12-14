export function readStoredJson(storage, key, fallback) {
  try {
    const raw = storage?.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStoredJson(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function calculateWeightedScore(questions, answers) {
  const total = questions.length;
  const correct = questions.reduce(
    (sum, question, index) => sum + (answers[index] === question.correct ? 1 : 0),
    0,
  );
  const maxWeight = questions.reduce((sum, question) => sum + Number(question.weight ?? 1), 0);
  const earnedWeight = questions.reduce(
    (sum, question, index) => sum + (answers[index] === question.correct ? Number(question.weight ?? 1) : 0),
    0,
  );
  return {
    correct,
    total,
    earnedWeight,
    maxWeight,
    score: maxWeight > 0 ? Math.round((earnedWeight / maxWeight) * 1000) / 100 : 0,
  };
}

export function buildMockErrorEntries(questions, answers, date = new Date().toISOString()) {
  return questions.flatMap((question, index) => {
    if (answers[index] === question.correct) return [];
    return [{
      question: question.text,
      correctAnswer: question.options?.[question.correct],
      chosenAnswer: question.options?.[answers[index]],
      explanation: question.explanation || '',
      topic: question.topicTitle || '',
      subject: question.subjectName || '',
      date,
    }];
  });
}

export function isValidMockDraft(value) {
  return Boolean(
    value &&
    Array.isArray(value.questions) &&
    value.questions.length === 70 &&
    value.answers &&
    typeof value.answers === 'object' &&
    !Array.isArray(value.answers),
  );
}
