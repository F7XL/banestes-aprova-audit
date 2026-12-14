export const EXAM_DURATION_SECONDS = 4 * 60 * 60;

export const EXAM_BLUEPRINT = [
  { name: 'Língua Portuguesa', count: 10, block: 'general', weight: 1 },
  { name: 'Matemática/Raciocínio Lógico e Quantitativo', count: 10, block: 'general', weight: 1 },
  { name: 'Atualidades do Mercado Financeiro', count: 5, block: 'general', weight: 1 },
  { name: 'Ética, Compliance e ESG', count: 5, block: 'general', weight: 1 },
  { name: 'Conhecimentos Bancários/Securitários', count: 15, block: 'specific', weight: 2 },
  { name: 'Matemática Financeira', count: 5, block: 'specific', weight: 2 },
  { name: 'Noções de Probabilidade e Estatística', count: 5, block: 'specific', weight: 2 },
  { name: 'Informática e Comportamentos Digitais', count: 5, block: 'specific', weight: 2 },
  { name: 'Vendas, Negociação e Atendimento', count: 10, block: 'specific', weight: 2 },
];

export function validateExamComposition(questions) {
  if (!Array.isArray(questions) || questions.length !== 70) {
    return { valid: false, reason: `A prova precisa conter 70 questões; foram encontradas ${questions?.length ?? 0}.` };
  }
  const general = questions.filter((q) => q.examBlock === 'general');
  const specific = questions.filter((q) => q.examBlock === 'specific');
  if (general.length !== 30 || specific.length !== 40) {
    return { valid: false, reason: 'A distribuição precisa ser 30 questões gerais e 40 específicas.' };
  }
  if (questions.reduce((sum, q) => sum + Number(q.weight || 0), 0) !== 110) {
    return { valid: false, reason: 'A pontuação máxima ponderada precisa ser 110 pontos.' };
  }
  const ids = questions.map((q) => q.id);
  if (new Set(ids).size !== ids.length) {
    return { valid: false, reason: 'O simulado contém questões repetidas.' };
  }
  for (const spec of EXAM_BLUEPRINT) {
    const found = questions.filter((q) => q.subjectName === spec.name);
    if (found.length !== spec.count || found.some((q) => q.examBlock !== spec.block || q.weight !== spec.weight)) {
      return { valid: false, reason: `Distribuição incorreta em ${spec.name}.` };
    }
  }
  return { valid: true, reason: null };
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function buildMockExam({ subjects, topics, topicQuestions, getQuiz, random = Math.random }) {
  const pool = [];
  for (const spec of EXAM_BLUEPRINT) {
    const subject = subjects.find((item) => item.name === spec.name);
    if (!subject) return { questions: [], error: `Disciplina não encontrada: ${spec.name}.` };
    if (subject.exam_block !== spec.block || Number(subject.weight) !== spec.weight) {
      return { questions: [], error: `O cadastro de ${spec.name} não corresponde ao bloco/peso do edital.` };
    }
    const subjectTopics = topics.filter((topic) => topic.subject_id === subject.id && topic.is_published !== false);
    const buckets = subjectTopics.map((topic) => {
      const stored = topicQuestions.filter((question) => question.topic_id === topic.id);
      const source = (stored.length ? stored.map((question) => ({
        id: question.id,
        text: question.prompt,
        options: question.options,
        correct: 'ABCDE'.indexOf(question.correct_option),
        explanation: question.explanation || '',
        sourceReference: question.source_reference,
        difficulty: question.difficulty,
      })) : getQuiz(spec.name, topic)).filter((question) =>
        question && typeof question.text === 'string' &&
        Array.isArray(question.options) && question.options.length === 5 &&
        Number.isInteger(question.correct) && question.correct >= 0 && question.correct <= 4
      );
      return shuffle(source.map((question, index) => ({
        ...question,
        id: question.id || `${topic.id}-generated-${index}`,
        topicTitle: topic.title,
        subjectName: spec.name,
        examBlock: spec.block,
        weight: spec.weight,
      })), random);
    }).filter((bucket) => bucket.length);
    const selected = [];
    let round = 0;
    while (selected.length < spec.count) {
      let added = false;
      for (const bucket of shuffle(buckets, random)) {
        if (bucket[round] && selected.length < spec.count) {
          selected.push(bucket[round]);
          added = true;
        }
      }
      if (!added) break;
      round += 1;
    }
    if (selected.length !== spec.count) {
      return { questions: [], error: `Questões insuficientes em ${spec.name}: necessárias ${spec.count}, disponíveis ${selected.length}.` };
    }
    pool.push(...selected);
  }
  const questions = shuffle(pool, random);
  const validation = validateExamComposition(questions);
  return validation.valid ? { questions, error: null } : { questions: [], error: validation.reason };
}

export function calculateSubjectBreakdown(questions, answers) {
  return EXAM_BLUEPRINT.map((spec) => {
    const group = questions.filter((question) => question.subjectName === spec.name);
    const correct = group.filter((question) => answers[questions.indexOf(question)] === question.correct).length;
    const earnedWeight = correct * spec.weight;
    const maxWeight = group.length * spec.weight;
    return {
      subject: spec.name,
      block: spec.block,
      weight: spec.weight,
      total: group.length,
      correct,
      earnedWeight,
      maxWeight,
      accuracy: group.length ? Math.round((correct / group.length) * 100) : 0,
      weightedScore: maxWeight ? Math.round((earnedWeight / maxWeight) * 1000) / 1000 : 0,
    };
  });
}

export function formatExamTime(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hours, minutes, secs].map((value) => String(value).padStart(2, '0')).join(':');
}

export function remainingExamSeconds(startedAt, now = Date.now()) {
  const start = Date.parse(startedAt);
  if (!Number.isFinite(start)) return EXAM_DURATION_SECONDS;
  return Math.max(0, EXAM_DURATION_SECONDS - Math.floor((now - start) / 1000));
}

export function buildQuestionAttemptRows(questions, answers, userId, attemptedAt = new Date().toISOString()) {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return questions.flatMap((question, index) => {
    if (!uuid.test(String(question.id || ''))) return [];
    const selected = answers[index];
    return [{
      user_id: userId,
      question_id: question.id,
      selected_option: Number.isInteger(selected) && selected >= 0 && selected <= 4 ? 'ABCDE'[selected] : null,
      is_correct: selected === question.correct,
      attempted_at: attemptedAt,
    }];
  });
}
