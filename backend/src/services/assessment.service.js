const mongoose = require('mongoose');
const AssessmentQuestion = require('../models/AssessmentQuestion');
const { APPROVED_CATEGORIES, APPROVED_DIFFICULTIES } = AssessmentQuestion;
const AssessmentAttempt = require('../models/AssessmentAttempt');
const { APPROVED_ATTEMPT_DIFFICULTIES } = AssessmentAttempt;

const DEFAULT_QUESTION_COUNT = 5;
const MIN_QUESTION_COUNT = 1;
const MAX_QUESTION_COUNT = 20;
const MAX_DURATION_SECONDS = 86400;
const WEAK_TOPIC_THRESHOLD = 70;
const WEAK_TOPIC_SKIPPED_THRESHOLD = 80;

const ASSESSMENT_CATEGORIES = [
  {
    slug: 'python',
    name: 'Python',
    description: 'Core Python syntax, data structures, functions, generators, and concurrency.',
    icon: '🐍',
    isActive: true,
  },
  {
    slug: 'machine-learning',
    name: 'Machine Learning',
    description: 'Supervised/unsupervised algorithms, generalization, evaluation metrics, and optimization.',
    icon: '🤖',
    isActive: true,
  },
  {
    slug: 'sql',
    name: 'SQL',
    description: 'Relational queries, joins, aggregations, window functions, indexing, and transactions.',
    icon: '🗄️',
    isActive: true,
  },
  {
    slug: 'web-development',
    name: 'Web Development',
    description: 'HTML semantics, CSS layout, DOM rendering, HTTP semantics, and browser security.',
    icon: '🌐',
    isActive: true,
  },
  {
    slug: 'communication',
    name: 'Communication',
    description: 'Active listening, stakeholder alignment, feedback delivery, and technical presentation.',
    icon: '💬',
    isActive: true,
  },
  {
    slug: 'javascript',
    name: 'JavaScript',
    description: 'Language mechanics, scope, prototypes, event loop, promises, and modern ES6+ patterns.',
    icon: '⚡',
    isActive: true,
  },
  {
    slug: 'react',
    name: 'React',
    description: 'Components, hooks lifecycle, state updates, reconciliation, memoization, and routing.',
    icon: '⚛️',
    isActive: true,
  },
  {
    slug: 'nodejs',
    name: 'Node.js',
    description: 'Runtime internals, Express middleware, streams, error handling, and API security.',
    icon: '🟩',
    isActive: true,
  },
];

const CATEGORY_MAP = new Map(ASSESSMENT_CATEGORIES.map((c) => [c.slug, c]));

/**
 * Domain error carrying an HTTP-aligned statusCode so downstream errorHandler
 * and controllers map service errors predictably without HTTP coupling in the service.
 */
class AssessmentServiceError extends Error {
  constructor(message, statusCode = 400, code = 'ASSESSMENT_ERROR') {
    super(message);
    this.name = 'AssessmentServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function assertValidObjectId(value, label = 'Identifier') {
  if (value === null || value === undefined) {
    throw new AssessmentServiceError(`${label} is required`, 400, 'INVALID_OBJECT_ID');
  }
  const str = String(value).trim();
  if (!/^[0-9a-fA-F]{24}$/.test(str) || !mongoose.Types.ObjectId.isValid(str)) {
    throw new AssessmentServiceError(`Invalid ${label} format`, 400, 'INVALID_OBJECT_ID');
  }
  return new mongoose.Types.ObjectId(str);
}

function roundToTwoDecimals(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculatePercentage(earnedMarks, totalMarks) {
  if (typeof totalMarks !== 'number' || !Number.isFinite(totalMarks) || totalMarks <= 0) {
    return 0;
  }
  if (typeof earnedMarks !== 'number' || !Number.isFinite(earnedMarks) || earnedMarks <= 0) {
    return 0;
  }
  const raw = (earnedMarks / totalMarks) * 100;
  return Math.min(100, Math.max(0, roundToTwoDecimals(raw)));
}

function calculateProficiencyLevel(scorePercentage) {
  const pct = typeof scorePercentage === 'number' && Number.isFinite(scorePercentage)
    ? scorePercentage
    : 0;
  if (pct >= 80) return 'Expert';
  if (pct >= 60) return 'Proficient';
  return 'Beginner';
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function validateSelectionParams({ category, difficulty = 'mixed', questionCount = DEFAULT_QUESTION_COUNT }) {
  if (typeof category !== 'string' || !category.trim()) {
    throw new AssessmentServiceError('Assessment category is required', 400, 'INVALID_CATEGORY');
  }
  const normalizedCategory = category.trim().toLowerCase();
  if (!APPROVED_CATEGORIES.includes(normalizedCategory)) {
    throw new AssessmentServiceError(
      `Unsupported assessment category: ${category}`,
      400,
      'INVALID_CATEGORY'
    );
  }

  const rawDiff = difficulty === undefined || difficulty === null ? 'mixed' : difficulty;
  if (typeof rawDiff !== 'string' || !rawDiff.trim()) {
    throw new AssessmentServiceError('Invalid assessment difficulty', 400, 'INVALID_DIFFICULTY');
  }
  const normalizedDifficulty = rawDiff.trim().toLowerCase();
  if (!APPROVED_ATTEMPT_DIFFICULTIES.includes(normalizedDifficulty)) {
    throw new AssessmentServiceError(
      `Invalid difficulty: ${difficulty}. Must be easy, medium, hard, or mixed`,
      400,
      'INVALID_DIFFICULTY'
    );
  }

  const rawCount =
    questionCount === undefined || questionCount === null ? DEFAULT_QUESTION_COUNT : questionCount;
  if (
    typeof rawCount !== 'number' ||
    !Number.isInteger(rawCount) ||
    rawCount < MIN_QUESTION_COUNT ||
    rawCount > MAX_QUESTION_COUNT
  ) {
    throw new AssessmentServiceError(
      `questionCount must be an integer between ${MIN_QUESTION_COUNT} and ${MAX_QUESTION_COUNT}`,
      400,
      'INVALID_QUESTION_COUNT'
    );
  }

  return {
    category: normalizedCategory,
    difficulty: normalizedDifficulty,
    questionCount: rawCount,
  };
}

/**
 * Randomly selects active mcq-single questions for a category and difficulty mode
 * using server-side MongoDB $sample aggregation without loading the full question bank.
 */
async function selectQuestions({
  category,
  difficulty = 'mixed',
  questionCount = DEFAULT_QUESTION_COUNT,
}) {
  const {
    category: normCategory,
    difficulty: normDifficulty,
    questionCount: normCount,
  } = validateSelectionParams({ category, difficulty, questionCount });

  if (normDifficulty !== 'mixed') {
    const sampled = await AssessmentQuestion.aggregate([
      {
        $match: {
          category: normCategory,
          difficulty: normDifficulty,
          isActive: true,
          questionType: 'mcq-single',
        },
      },
      { $sample: { size: normCount } },
    ]);

    const unique = deduplicateById(sampled);
    if (unique.length === 0) {
      throw new AssessmentServiceError(
        `No active questions found for category "${normCategory}" and difficulty "${normDifficulty}"`,
        404,
        'NO_QUESTIONS_FOUND'
      );
    }
    return unique;
  }

  // Mixed difficulty: count per bucket without loading documents, then distribute fairly
  const bucketCounts = await AssessmentQuestion.aggregate([
    {
      $match: {
        category: normCategory,
        difficulty: { $in: APPROVED_DIFFICULTIES },
        isActive: true,
        questionType: 'mcq-single',
      },
    },
    { $group: { _id: '$difficulty', count: { $sum: 1 } } },
  ]);

  const availableByDiff = { easy: 0, medium: 0, hard: 0 };
  for (const entry of bucketCounts) {
    if (APPROVED_DIFFICULTIES.includes(entry._id)) {
      availableByDiff[entry._id] = entry.count;
    }
  }

  const totalAvailable =
    availableByDiff.easy + availableByDiff.medium + availableByDiff.hard;

  if (totalAvailable === 0) {
    throw new AssessmentServiceError(
      `No active questions found for category "${normCategory}"`,
      404,
      'NO_QUESTIONS_FOUND'
    );
  }

  const targetCount = Math.min(normCount, totalAvailable);
  const nonEmptyBuckets = shuffleArray(
    APPROVED_DIFFICULTIES.filter((d) => availableByDiff[d] > 0)
  );

  const quotas = { easy: 0, medium: 0, hard: 0 };
  let remaining = targetCount;
  let allocated = true;
  while (remaining > 0 && allocated) {
    allocated = false;
    for (const diff of nonEmptyBuckets) {
      if (remaining === 0) break;
      if (quotas[diff] < availableByDiff[diff]) {
        quotas[diff] += 1;
        remaining -= 1;
        allocated = true;
      }
    }
  }

  const bucketSamples = await Promise.all(
    APPROVED_DIFFICULTIES.filter((diff) => quotas[diff] > 0).map((diff) =>
      AssessmentQuestion.aggregate([
        {
          $match: {
            category: normCategory,
            difficulty: diff,
            isActive: true,
            questionType: 'mcq-single',
          },
        },
        { $sample: { size: quotas[diff] } },
      ])
    )
  );

  const combined = deduplicateById(bucketSamples.flat());
  if (combined.length === 0) {
    throw new AssessmentServiceError(
      `No active questions found for category "${normCategory}"`,
      404,
      'NO_QUESTIONS_FOUND'
    );
  }

  return shuffleArray(combined);
}

function deduplicateById(docs) {
  const seen = new Set();
  const result = [];
  for (const doc of docs) {
    if (!doc || !doc._id) continue;
    const key = String(doc._id);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(doc);
    }
  }
  return result;
}

/**
 * Starts an authenticated assessment attempt, persists immutable question snapshots
 * (including server-protected answer keys and explanations), and returns a safe DTO.
 */
async function startAssessment({
  userId,
  category,
  difficulty = 'mixed',
  questionCount = DEFAULT_QUESTION_COUNT,
}) {
  const validUserId = assertValidObjectId(userId, 'User ID');
  const selectedQuestions = await selectQuestions({ category, difficulty, questionCount });

  const { category: normCategory, difficulty: normDifficulty } = validateSelectionParams({
    category,
    difficulty,
    questionCount: selectedQuestions.length,
  });

  const questionSnapshots = selectedQuestions.map((q) => {
    if (
      !Array.isArray(q.options) ||
      q.options.length < 2 ||
      typeof q.correctOptionIndex !== 'number' ||
      !Number.isInteger(q.correctOptionIndex) ||
      q.correctOptionIndex < 0 ||
      q.correctOptionIndex >= q.options.length ||
      typeof q.explanation !== 'string' ||
      !q.explanation.trim()
    ) {
      throw new AssessmentServiceError(
        'Selected question contains invalid server data',
        500,
        'CORRUPTED_QUESTION_DATA'
      );
    }

    const marks =
      typeof q.marks === 'number' && Number.isFinite(q.marks) && q.marks > 0 ? q.marks : 1;

    return {
      question: q._id,
      promptSnapshot: q.prompt,
      optionsSnapshot: [...q.options],
      topicSnapshot: q.topic,
      difficultySnapshot: q.difficulty,
      marks,
      selectedOptionIndex: null,
      correctOptionIndex: q.correctOptionIndex,
      isCorrect: null,
      explanation: q.explanation,
    };
  });

  const totalQuestions = questionSnapshots.length;
  const totalMarks = roundToTwoDecimals(
    questionSnapshots.reduce((sum, q) => sum + q.marks, 0)
  );
  const startedAt = new Date();

  const attempt = await AssessmentAttempt.create({
    user: validUserId,
    category: normCategory,
    difficulty: normDifficulty,
    status: 'in-progress',
    questions: questionSnapshots,
    totalQuestions,
    totalMarks,
    earnedMarks: 0,
    correctCount: 0,
    incorrectCount: 0,
    unansweredCount: 0,
    scorePercentage: 0,
    proficiencyLevel: null,
    startedAt,
    completedAt: null,
    durationSeconds: 0,
  });

  const categoryMeta = CATEGORY_MAP.get(attempt.category);

  return {
    attemptId: String(attempt._id),
    category: attempt.category,
    categoryName: categoryMeta ? categoryMeta.name : attempt.category,
    difficulty: attempt.difficulty,
    status: attempt.status,
    totalQuestions: attempt.totalQuestions,
    totalMarks: attempt.totalMarks,
    startedAt: attempt.startedAt,
    questions: attempt.questions.map((q) => ({
      questionId: String(q.question),
      prompt: q.promptSnapshot,
      options: [...q.optionsSnapshot],
      topic: q.topicSnapshot,
      difficulty: q.difficultySnapshot,
      marks: q.marks,
    })),
  };
}

/**
 * Computes topic-wise breakdown strictly from evaluated attempt question snapshots.
 */
function calculateTopicBreakdown(evaluatedQuestions) {
  if (!Array.isArray(evaluatedQuestions) || evaluatedQuestions.length === 0) {
    return [];
  }

  const byTopic = new Map();

  for (const q of evaluatedQuestions) {
    const topic = q.topicSnapshot;
    if (!byTopic.has(topic)) {
      byTopic.set(topic, {
        topic,
        totalQuestions: 0,
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 0,
        earnedMarks: 0,
        totalMarks: 0,
      });
    }

    const stats = byTopic.get(topic);
    const marks = typeof q.marks === 'number' && Number.isFinite(q.marks) && q.marks > 0 ? q.marks : 1;

    stats.totalQuestions += 1;
    stats.totalMarks = roundToTwoDecimals(stats.totalMarks + marks);

    if (q.selectedOptionIndex === null || q.selectedOptionIndex === undefined) {
      stats.unansweredCount += 1;
    } else if (q.isCorrect === true) {
      stats.correctCount += 1;
      stats.earnedMarks = roundToTwoDecimals(stats.earnedMarks + marks);
    } else {
      stats.incorrectCount += 1;
    }
  }

  return Array.from(byTopic.values())
    .map((entry) => ({
      ...entry,
      percentage: calculatePercentage(entry.earnedMarks, entry.totalMarks),
    }))
    .sort((a, b) => {
      if (a.percentage !== b.percentage) return a.percentage - b.percentage;
      if (b.unansweredCount !== a.unansweredCount) return b.unansweredCount - a.unansweredCount;
      return a.topic.localeCompare(b.topic);
    });
}

/**
 * Generates deterministic recommendations strictly from weak topic performance.
 * Weak-topic rule: percentage < 70% OR (unansweredCount > 0 AND percentage < 80%).
 */
function generateWeakTopicRecommendations(topicBreakdown, category) {
  const categoryMeta = CATEGORY_MAP.get(category);
  const categoryName = categoryMeta ? categoryMeta.name : category;

  if (!Array.isArray(topicBreakdown) || topicBreakdown.length === 0) {
    return {
      recommendations: [],
      recommendationSummary: {
        status: 'no-weak-topics',
        message: 'No topic weaknesses identified.',
      },
    };
  }

  const weakTopics = topicBreakdown.filter(
    (t) =>
      t.percentage < WEAK_TOPIC_THRESHOLD ||
      (t.unansweredCount > 0 && t.percentage < WEAK_TOPIC_SKIPPED_THRESHOLD)
  );

  if (weakTopics.length === 0) {
    return {
      recommendations: [],
      recommendationSummary: {
        status: 'no-weak-topics',
        message: `Strong performance across all evaluated ${categoryName} topics with no critical skill gaps detected.`,
      },
    };
  }

  const recommendations = weakTopics.map((t) => {
    const isHigh = t.percentage < 50 || t.unansweredCount === t.totalQuestions;
    const priority = isHigh ? 'high' : 'medium';

    const unansweredNote =
      t.unansweredCount > 0
        ? ` (${t.unansweredCount} unanswered)`
        : '';

    const reason = `Scored ${t.percentage}% (${t.correctCount}/${t.totalQuestions} correct, ${t.earnedMarks}/${t.totalMarks} marks)${unansweredNote} in ${t.topic}.`;

    const suggestedAction =
      t.unansweredCount > 0 && t.incorrectCount === 0
        ? `Complete timed practice questions on ${t.topic} in ${categoryName} to improve response speed and coverage.`
        : `Review ${t.topic} core concepts in ${categoryName} and retry targeted practice questions before moving up in difficulty.`;

    return {
      category,
      categoryName,
      topic: t.topic,
      percentage: t.percentage,
      earnedMarks: t.earnedMarks,
      totalMarks: t.totalMarks,
      totalQuestions: t.totalQuestions,
      correctCount: t.correctCount,
      incorrectCount: t.incorrectCount,
      unansweredCount: t.unansweredCount,
      priority,
      reason,
      suggestedAction,
    };
  });

  return {
    recommendations,
    recommendationSummary: {
      status: 'weak-topics-found',
      weakTopicCount: recommendations.length,
      message: `Identified ${recommendations.length} topic area(s) in ${categoryName} needing focused review.`,
    },
  };
}

/**
 * Validates submitted answers, evaluates them server-side against trusted answer keys,
 * persists completed state atomically to prevent concurrent/duplicate completion,
 * and returns the scored review DTO with topic breakdown and recommendations.
 *
 * Expected answer item contract: `{ questionId: string, selectedOptionIndex: number | null }`
 */
async function submitAssessment({ attemptId, userId, answers, durationSeconds }) {
  const validAttemptId = assertValidObjectId(attemptId, 'Attempt ID');
  const validUserId = assertValidObjectId(userId, 'User ID');

  if (!Array.isArray(answers)) {
    throw new AssessmentServiceError('answers must be an array', 400, 'INVALID_ANSWERS');
  }

  let resolvedDurationInput = null;
  if (durationSeconds !== undefined && durationSeconds !== null) {
    if (
      typeof durationSeconds !== 'number' ||
      !Number.isFinite(durationSeconds) ||
      durationSeconds < 0 ||
      durationSeconds > MAX_DURATION_SECONDS
    ) {
      throw new AssessmentServiceError(
        `durationSeconds must be a finite number between 0 and ${MAX_DURATION_SECONDS}`,
        400,
        'INVALID_DURATION'
      );
    }
    resolvedDurationInput = Math.round(durationSeconds);
  }

  const attempt = await AssessmentAttempt.findOne({
    _id: validAttemptId,
    user: validUserId,
  })
    .select('+questions.correctOptionIndex +questions.explanation')
    .lean();

  if (!attempt) {
    throw new AssessmentServiceError('Assessment attempt not found', 404, 'ATTEMPT_NOT_FOUND');
  }

  if (attempt.status === 'completed') {
    throw new AssessmentServiceError(
      'Assessment attempt has already been submitted',
      409,
      'ATTEMPT_ALREADY_COMPLETED'
    );
  }

  if (attempt.status !== 'in-progress') {
    throw new AssessmentServiceError(
      'Assessment attempt is not in a submittable state',
      409,
      'INVALID_ATTEMPT_STATE'
    );
  }

  const snapshotMap = new Map();
  const questionObjectIds = [];
  for (const snap of attempt.questions) {
    const key = String(snap.question);
    snapshotMap.set(key, snap);
    questionObjectIds.push(snap.question);
  }

  const seenQuestionIds = new Set();
  const submittedAnswerMap = new Map();

  for (let i = 0; i < answers.length; i++) {
    const item = answers[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new AssessmentServiceError(
        `Malformed answer object at index ${i}`,
        400,
        'INVALID_ANSWER_ENTRY'
      );
    }

    if (item.questionId === null || item.questionId === undefined) {
      throw new AssessmentServiceError(
        `Missing questionId at answer index ${i}`,
        400,
        'MISSING_QUESTION_ID'
      );
    }

    const qIdStr = String(item.questionId).trim();
    if (!/^[0-9a-fA-F]{24}$/.test(qIdStr)) {
      throw new AssessmentServiceError(
        `Invalid questionId format at answer index ${i}`,
        400,
        'INVALID_QUESTION_ID'
      );
    }

    if (seenQuestionIds.has(qIdStr)) {
      throw new AssessmentServiceError(
        `Duplicate questionId submitted: ${qIdStr}`,
        400,
        'DUPLICATE_QUESTION_ID'
      );
    }
    seenQuestionIds.add(qIdStr);

    const snapshot = snapshotMap.get(qIdStr);
    if (!snapshot) {
      throw new AssessmentServiceError(
        `Submitted questionId does not belong to this assessment attempt: ${qIdStr}`,
        400,
        'UNKNOWN_QUESTION_ID'
      );
    }

    if (item.selectedOptionIndex === undefined) {
      throw new AssessmentServiceError(
        `selectedOptionIndex is required (integer index or null) for question ${qIdStr}`,
        400,
        'INVALID_OPTION_INDEX'
      );
    }

    if (item.selectedOptionIndex !== null) {
      const idx = item.selectedOptionIndex;
      if (
        typeof idx !== 'number' ||
        !Number.isInteger(idx) ||
        idx < 0 ||
        idx >= snapshot.optionsSnapshot.length
      ) {
        throw new AssessmentServiceError(
          `selectedOptionIndex out of range for question ${qIdStr}`,
          400,
          'INVALID_OPTION_INDEX'
        );
      }
    }

    submittedAnswerMap.set(qIdStr, item.selectedOptionIndex);
  }

  // Authoritative question bank lookup for active questions, with snapshot fallback if retired/removed
  const liveQuestionDocs = await AssessmentQuestion.find({
    _id: { $in: questionObjectIds },
  })
    .select('+correctOptionIndex +explanation isActive options')
    .lean();

  const liveQuestionMap = new Map(liveQuestionDocs.map((q) => [String(q._id), q]));

  let earnedMarks = 0;
  let totalMarks = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const evaluatedQuestions = attempt.questions.map((snap) => {
    const qIdStr = String(snap.question);
    const liveQ = liveQuestionMap.get(qIdStr);

    const optionsMatch =
      liveQ &&
      Array.isArray(liveQ.options) &&
      liveQ.options.length === snap.optionsSnapshot.length &&
      liveQ.options.every((opt, idx) => opt === snap.optionsSnapshot[idx]);

    const liveValid =
      liveQ &&
      liveQ.isActive !== false &&
      optionsMatch &&
      typeof liveQ.correctOptionIndex === 'number' &&
      Number.isInteger(liveQ.correctOptionIndex) &&
      liveQ.correctOptionIndex >= 0 &&
      liveQ.correctOptionIndex < snap.optionsSnapshot.length;

    const snapshotValid =
      typeof snap.correctOptionIndex === 'number' &&
      Number.isInteger(snap.correctOptionIndex) &&
      snap.correctOptionIndex >= 0 &&
      snap.correctOptionIndex < snap.optionsSnapshot.length;

    let authoritativeCorrectIndex;
    let authoritativeExplanation;

    if (liveValid) {
      authoritativeCorrectIndex = liveQ.correctOptionIndex;
      authoritativeExplanation =
        typeof liveQ.explanation === 'string' && liveQ.explanation.trim()
          ? liveQ.explanation.trim()
          : snap.explanation;
    } else if (snapshotValid) {
      authoritativeCorrectIndex = snap.correctOptionIndex;
      authoritativeExplanation = snap.explanation;
    } else {
      throw new AssessmentServiceError(
        'Missing or corrupted answer key for an assessment question',
        500,
        'CORRUPTED_ANSWER_KEY'
      );
    }

    if (typeof authoritativeExplanation !== 'string' || !authoritativeExplanation.trim()) {
      authoritativeExplanation = 'Explanation unavailable.';
    }

    const questionMarks =
      typeof snap.marks === 'number' && Number.isFinite(snap.marks) && snap.marks > 0
        ? snap.marks
        : 1;
    totalMarks = roundToTwoDecimals(totalMarks + questionMarks);

    const selectedOptionIndex = submittedAnswerMap.has(qIdStr)
      ? submittedAnswerMap.get(qIdStr)
      : null;

    let isCorrect = false;
    if (selectedOptionIndex === null) {
      unansweredCount += 1;
      isCorrect = false;
    } else if (selectedOptionIndex === authoritativeCorrectIndex) {
      correctCount += 1;
      earnedMarks = roundToTwoDecimals(earnedMarks + questionMarks);
      isCorrect = true;
    } else {
      incorrectCount += 1;
      isCorrect = false;
    }

    return {
      question: snap.question,
      promptSnapshot: snap.promptSnapshot,
      optionsSnapshot: [...snap.optionsSnapshot],
      topicSnapshot: snap.topicSnapshot,
      difficultySnapshot: snap.difficultySnapshot,
      marks: questionMarks,
      selectedOptionIndex,
      correctOptionIndex: authoritativeCorrectIndex,
      isCorrect,
      explanation: authoritativeExplanation,
    };
  });

  const scorePercentage = calculatePercentage(earnedMarks, totalMarks);
  const proficiencyLevel = calculateProficiencyLevel(scorePercentage);

  const now = new Date();
  const startedAtMs = new Date(attempt.startedAt).getTime();
  const completedAt = now.getTime() < startedAtMs ? new Date(startedAtMs) : now;
  const elapsedSeconds = Math.max(0, Math.round((completedAt.getTime() - startedAtMs) / 1000));
  const finalDurationSeconds =
    resolvedDurationInput !== null
      ? resolvedDurationInput
      : Math.min(MAX_DURATION_SECONDS, elapsedSeconds);

  // Atomic conditional transition guards against concurrent / duplicate submissions
  const updatedAttempt = await AssessmentAttempt.findOneAndUpdate(
    {
      _id: validAttemptId,
      user: validUserId,
      status: 'in-progress',
    },
    {
      $set: {
        status: 'completed',
        questions: evaluatedQuestions,
        earnedMarks,
        correctCount,
        incorrectCount,
        unansweredCount,
        scorePercentage,
        proficiencyLevel,
        completedAt,
        durationSeconds: finalDurationSeconds,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  )
    .select('+questions.correctOptionIndex +questions.explanation')
    .lean();

  if (!updatedAttempt) {
    throw new AssessmentServiceError(
      'Assessment attempt has already been submitted',
      409,
      'ATTEMPT_ALREADY_COMPLETED'
    );
  }

  const categoryMeta = CATEGORY_MAP.get(updatedAttempt.category);
  const categoryName = categoryMeta ? categoryMeta.name : updatedAttempt.category;

  const topicBreakdown = calculateTopicBreakdown(updatedAttempt.questions);
  const { recommendations, recommendationSummary } = generateWeakTopicRecommendations(
    topicBreakdown,
    updatedAttempt.category
  );

  return {
    attempt: {
      _id: String(updatedAttempt._id),
      category: updatedAttempt.category,
      categoryName,
      difficulty: updatedAttempt.difficulty,
      status: updatedAttempt.status,
      totalQuestions: updatedAttempt.totalQuestions,
      totalMarks: updatedAttempt.totalMarks,
      earnedMarks: updatedAttempt.earnedMarks,
      correctCount: updatedAttempt.correctCount,
      incorrectCount: updatedAttempt.incorrectCount,
      unansweredCount: updatedAttempt.unansweredCount,
      scorePercentage: updatedAttempt.scorePercentage,
      proficiencyLevel: updatedAttempt.proficiencyLevel,
      startedAt: updatedAttempt.startedAt,
      completedAt: updatedAttempt.completedAt,
      durationSeconds: updatedAttempt.durationSeconds,
      questions: updatedAttempt.questions.map((q) => ({
        questionId: String(q.question),
        prompt: q.promptSnapshot,
        options: [...q.optionsSnapshot],
        topic: q.topicSnapshot,
        difficulty: q.difficultySnapshot,
        marks: q.marks,
        selectedOptionIndex: q.selectedOptionIndex,
        correctOptionIndex: q.correctOptionIndex,
        isCorrect: q.isCorrect,
        explanation: q.explanation,
      })),
    },
    topicBreakdown,
    recommendations,
    recommendationSummary,
  };
}

module.exports = {
  ASSESSMENT_CATEGORIES,
  DEFAULT_QUESTION_COUNT,
  MIN_QUESTION_COUNT,
  MAX_QUESTION_COUNT,
  WEAK_TOPIC_THRESHOLD,
  WEAK_TOPIC_SKIPPED_THRESHOLD,
  AssessmentServiceError,
  selectQuestions,
  startAssessment,
  submitAssessment,
  calculateProficiencyLevel,
  calculateTopicBreakdown,
  generateWeakTopicRecommendations,
};
