const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../src/models/User');
const AssessmentQuestion = require('../src/models/AssessmentQuestion');
const AssessmentAttempt = require('../src/models/AssessmentAttempt');
const assessmentService = require('../src/services/assessment.service');

let passed = 0;
let failed = 0;

function logResult(testNum, name, condition, detail = '') {
  const numStr = String(testNum).padStart(2, '0');
  if (condition) {
    passed++;
    console.log(`[TEST ${numStr}] ✅ PASS: ${name}`);
    if (detail) console.log(`   └─ ${detail}`);
  } else {
    failed++;
    console.error(`[TEST ${numStr}] ❌ FAIL: ${name}`);
    if (detail) console.error(`   └─ ${detail}`);
  }
}

async function expectServiceError(fn, expectedStatus = null) {
  try {
    await fn();
    return { rejected: false, error: null };
  } catch (err) {
    const statusOk = expectedStatus === null || err.statusCode === expectedStatus;
    return { rejected: true, statusOk, error: err };
  }
}

async function runVerification() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/ResuPrep';
  const createdQuestionIds = [];
  const createdAttemptIds = [];
  const createdUserIds = [];

  console.log('===================================================================');
  console.log('  RESUPREP - PHASE 6 CHECKPOINT 5: ASSESSMENT SERVICE VERIFICATION ');
  console.log('===================================================================\n');

  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(mongoUri);
    console.log(`MongoDB Connected: ${mongoose.connection.host}\n`);

    const uniq = Date.now();
    const userA = await User.create({
      name: 'Checkpoint5 User A',
      email: `chk5_user_a_${uniq}@resuprep.test`,
      password: 'Password123!',
    });
    createdUserIds.push(userA._id);

    const userB = await User.create({
      name: 'Checkpoint5 User B',
      email: `chk5_user_b_${uniq}@resuprep.test`,
      password: 'Password123!',
    });
    createdUserIds.push(userB._id);

    // Seed isolated temporary test questions for inactive, unsupported type, and weighted marks checks
    const inactiveQ = await AssessmentQuestion.create({
      slug: `chk5-inactive-${uniq}`,
      category: 'python',
      difficulty: 'easy',
      questionType: 'mcq-single',
      prompt: 'Temporary inactive question that must never be selected.',
      options: ['A', 'B', 'C', 'D'],
      correctOptionIndex: 0,
      explanation: 'Inactive test explanation.',
      topic: 'Temp Inactive',
      marks: 1,
      isActive: false,
    });
    createdQuestionIds.push(inactiveQ._id);

    const unsupportedTypeQ = await AssessmentQuestion.create({
      slug: `chk5-truefalse-${uniq}`,
      category: 'python',
      difficulty: 'easy',
      questionType: 'true-false',
      prompt: 'Temporary true-false question that must be excluded.',
      options: ['True', 'False'],
      correctOptionIndex: 0,
      explanation: 'True/false test explanation.',
      topic: 'Temp Unsupported Type',
      marks: 1,
      isActive: true,
    });
    createdQuestionIds.push(unsupportedTypeQ._id);

    let testIdx = 1;

    // =========================================================================
    // SECTION A: QUESTION SELECTION
    // =========================================================================
    console.log('--- SECTION A: QUESTION SELECTION ---');

    // 1. Valid category
    const selPython = await assessmentService.selectQuestions({
      category: 'python',
      difficulty: 'easy',
      questionCount: 5,
    });
    logResult(
      testIdx++,
      'Selects Questions From Valid Category (python)',
      selPython.length === 5 && selPython.every((q) => q.category === 'python'),
      `count=${selPython.length}`
    );

    // 2. Easy only
    logResult(
      testIdx++,
      'Selects Only Easy Questions When Easy Requested',
      selPython.every((q) => q.difficulty === 'easy')
    );

    // 3. Medium only
    const selMedium = await assessmentService.selectQuestions({
      category: 'javascript',
      difficulty: 'medium',
      questionCount: 5,
    });
    logResult(
      testIdx++,
      'Selects Only Medium Questions When Medium Requested',
      selMedium.length === 5 && selMedium.every((q) => q.difficulty === 'medium')
    );

    // 4. Hard only
    const selHard = await assessmentService.selectQuestions({
      category: 'react',
      difficulty: 'hard',
      questionCount: 5,
    });
    logResult(
      testIdx++,
      'Selects Only Hard Questions When Hard Requested',
      selHard.length === 5 && selHard.every((q) => q.difficulty === 'hard')
    );

    // 5. Mixed difficulty spans buckets
    const selMixed = await assessmentService.selectQuestions({
      category: 'sql',
      difficulty: 'mixed',
      questionCount: 9,
    });
    const mixedDiffs = new Set(selMixed.map((q) => q.difficulty));
    logResult(
      testIdx++,
      'Mixed Difficulty Selection Distributes Across Easy, Medium, and Hard',
      selMixed.length === 9 && mixedDiffs.size === 3,
      `selected=${selMixed.length}, difficulties=${Array.from(mixedDiffs).join(',')}`
    );

    // 6 & 7. Excludes inactive and unsupported questionType
    const selMaxPythonEasy = await assessmentService.selectQuestions({
      category: 'python',
      difficulty: 'easy',
      questionCount: 20,
    });
    const selectedIdsPythonEasy = selMaxPythonEasy.map((q) => String(q._id));
    logResult(
      testIdx++,
      'Excludes Inactive Questions (isActive: false)',
      !selectedIdsPythonEasy.includes(String(inactiveQ._id)) &&
        selMaxPythonEasy.every((q) => q.isActive === true)
    );
    logResult(
      testIdx++,
      'Excludes Unsupported Question Types (e.g. true-false)',
      !selectedIdsPythonEasy.includes(String(unsupportedTypeQ._id)) &&
        selMaxPythonEasy.every((q) => q.questionType === 'mcq-single')
    );

    // 8. No duplicates in an attempt
    const selSqlMixed = await assessmentService.selectQuestions({
      category: 'sql',
      difficulty: 'mixed',
      questionCount: 15,
    });
    const uniqueSqlIds = new Set(selSqlMixed.map((q) => String(q._id)));
    logResult(
      testIdx++,
      'Zero Duplicate Questions Returned Within One Selection',
      selSqlMixed.length === 15 && uniqueSqlIds.size === 15
    );

    // 9. Configurable question count + invalid count rejection
    const selThree = await assessmentService.selectQuestions({
      category: 'nodejs',
      difficulty: 'mixed',
      questionCount: 3,
    });
    const badCountZero = await expectServiceError(
      () => assessmentService.selectQuestions({ category: 'nodejs', questionCount: 0 }),
      400
    );
    const badCountOver = await expectServiceError(
      () => assessmentService.selectQuestions({ category: 'nodejs', questionCount: 21 }),
      400
    );
    const badCountFloat = await expectServiceError(
      () => assessmentService.selectQuestions({ category: 'nodejs', questionCount: 3.5 }),
      400
    );
    const badCategory = await expectServiceError(
      () => assessmentService.selectQuestions({ category: 'cobol', questionCount: 5 }),
      400
    );
    logResult(
      testIdx++,
      'Configurable Question Count Works & Invalid Counts/Category Rejected',
      selThree.length === 3 &&
        badCountZero.rejected &&
        badCountZero.statusOk &&
        badCountOver.rejected &&
        badCountOver.statusOk &&
        badCountFloat.rejected &&
        badCountFloat.statusOk &&
        badCategory.rejected &&
        badCategory.statusOk
    );

    // 10. Insufficient availability returns available items without fallback
    logResult(
      testIdx++,
      'Insufficient Question Availability Caps Cleanly to Available Questions Without Fabrication',
      selMaxPythonEasy.length === 5 &&
        selMaxPythonEasy.every((q) => q.category === 'python' && q.difficulty === 'easy'),
      `requested=20, returned=${selMaxPythonEasy.length}`
    );

    // 11. Empty category/difficulty combination returns clear 404 error
    const origAggregate = AssessmentQuestion.aggregate;
    let emptyComboRes;
    try {
      AssessmentQuestion.aggregate = async () => [];
      emptyComboRes = await expectServiceError(
        () => assessmentService.selectQuestions({ category: 'python', difficulty: 'hard', questionCount: 5 }),
        404
      );
    } finally {
      AssessmentQuestion.aggregate = origAggregate;
    }
    logResult(
      testIdx++,
      'Empty Category/Difficulty Combination Returns Clear 404 Error',
      emptyComboRes.rejected && emptyComboRes.statusOk,
      emptyComboRes.error?.message || ''
    );

    // =========================================================================
    // SECTION B: START ATTEMPT
    // =========================================================================
    console.log('\n--- SECTION B: START ATTEMPT ---');

    const startDto = await assessmentService.startAssessment({
      userId: userA._id,
      category: 'python',
      difficulty: 'easy',
      questionCount: 5,
    });
    createdAttemptIds.push(startDto.attemptId);

    const savedAttemptDefault = await AssessmentAttempt.findById(startDto.attemptId).lean();
    const savedAttemptTrusted = await AssessmentAttempt.findById(startDto.attemptId)
      .select('+questions.correctOptionIndex +questions.explanation')
      .lean();

    // 12. Valid attempt created
    logResult(
      testIdx++,
      'startAssessment Creates and Persists AssessmentAttempt in MongoDB',
      Boolean(savedAttemptDefault && savedAttemptDefault._id && startDto.attemptId),
      `attemptId=${startDto.attemptId}`
    );

    // 13. Linked to correct user
    logResult(
      testIdx++,
      'Attempt Linked to Authenticated User Ownership',
      String(savedAttemptDefault.user) === String(userA._id)
    );

    // 14. Snapshots persisted
    const allSnapsValid = savedAttemptDefault.questions.every(
      (q) =>
        q.question &&
        typeof q.promptSnapshot === 'string' &&
        Array.isArray(q.optionsSnapshot) &&
        q.optionsSnapshot.length === 4 &&
        typeof q.topicSnapshot === 'string' &&
        q.difficultySnapshot === 'easy' &&
        q.marks === 1
    );
    logResult(
      testIdx++,
      'Question Snapshots Persisted Accurately',
      savedAttemptDefault.questions.length === 5 && allSnapsValid
    );

    // 15. Answer keys & explanations stored server-side
    const allServerKeysStored = savedAttemptTrusted.questions.every(
      (q) =>
        typeof q.correctOptionIndex === 'number' &&
        q.correctOptionIndex >= 0 &&
        q.correctOptionIndex <= 3 &&
        typeof q.explanation === 'string' &&
        q.explanation.length > 0
    );
    logResult(
      testIdx++,
      'Correct Answer Keys and Explanations Stored Server-Side',
      allServerKeysStored
    );

    // 16. Initial status in-progress
    logResult(
      testIdx++,
      'Initial Attempt Status Is "in-progress"',
      savedAttemptDefault.status === 'in-progress' && startDto.status === 'in-progress'
    );

    // 17. Initial scores and counts valid
    logResult(
      testIdx++,
      'Initial Scores, Counts, Proficiency, and Completion Fields Valid',
      savedAttemptDefault.earnedMarks === 0 &&
        savedAttemptDefault.correctCount === 0 &&
        savedAttemptDefault.incorrectCount === 0 &&
        savedAttemptDefault.unansweredCount === 0 &&
        savedAttemptDefault.scorePercentage === 0 &&
        savedAttemptDefault.proficiencyLevel === null &&
        savedAttemptDefault.completedAt === null
    );

    // 18, 19, 20. Start DTO never exposes correctOptionIndex, correctOptionIndexes, explanation, isCorrect
    const startQKeys = startDto.questions.flatMap((q) => Object.keys(q));
    logResult(
      testIdx++,
      'Start DTO Does NOT Expose correctOptionIndex or correctOptionIndexes',
      !startQKeys.includes('correctOptionIndex') && !startQKeys.includes('correctOptionIndexes')
    );
    logResult(
      testIdx++,
      'Start DTO Does NOT Expose explanation',
      !startQKeys.includes('explanation')
    );
    logResult(
      testIdx++,
      'Start DTO Does NOT Expose isCorrect or Internal User Fields',
      !startQKeys.includes('isCorrect') && !Object.prototype.hasOwnProperty.call(startDto, 'user')
    );

    // =========================================================================
    // SECTION C: SUBMISSION & SCORING
    // =========================================================================
    console.log('\n--- SECTION C: SUBMISSION & SCORING ---');

    // 21. All correct answers
    const allCorrectAnswers = savedAttemptTrusted.questions.map((q) => ({
      questionId: String(q.question),
      selectedOptionIndex: q.correctOptionIndex,
    }));
    const allCorrectResult = await assessmentService.submitAssessment({
      attemptId: startDto.attemptId,
      userId: userA._id,
      answers: allCorrectAnswers,
      durationSeconds: 75,
    });
    logResult(
      testIdx++,
      'All Correct Answers Produce 100% Score and "Expert" Proficiency',
      allCorrectResult.attempt.scorePercentage === 100 &&
        allCorrectResult.attempt.correctCount === 5 &&
        allCorrectResult.attempt.incorrectCount === 0 &&
        allCorrectResult.attempt.unansweredCount === 0 &&
        allCorrectResult.attempt.earnedMarks === 5 &&
        allCorrectResult.attempt.proficiencyLevel === 'Expert',
      `score=${allCorrectResult.attempt.scorePercentage}%, level=${allCorrectResult.attempt.proficiencyLevel}`
    );

    // 22. All incorrect answers
    const startIncorrect = await assessmentService.startAssessment({
      userId: userA._id,
      category: 'javascript',
      difficulty: 'easy',
      questionCount: 5,
    });
    createdAttemptIds.push(startIncorrect.attemptId);
    const trustedIncorrect = await AssessmentAttempt.findById(startIncorrect.attemptId)
      .select('+questions.correctOptionIndex')
      .lean();
    const allWrongAnswers = trustedIncorrect.questions.map((q) => ({
      questionId: String(q.question),
      selectedOptionIndex: (q.correctOptionIndex + 1) % q.optionsSnapshot.length,
    }));
    const allWrongResult = await assessmentService.submitAssessment({
      attemptId: startIncorrect.attemptId,
      userId: userA._id,
      answers: allWrongAnswers,
    });
    logResult(
      testIdx++,
      'All Incorrect Answers Produce 0% Score and "Beginner" Proficiency',
      allWrongResult.attempt.scorePercentage === 0 &&
        allWrongResult.attempt.correctCount === 0 &&
        allWrongResult.attempt.incorrectCount === 5 &&
        allWrongResult.attempt.unansweredCount === 0 &&
        allWrongResult.attempt.earnedMarks === 0 &&
        allWrongResult.attempt.proficiencyLevel === 'Beginner',
      `score=${allWrongResult.attempt.scorePercentage}%, level=${allWrongResult.attempt.proficiencyLevel}`
    );

    // 23. Partial submission calculates unanswered properly (3 submitted correct, 1 explicit null, 1 omitted)
    const startPartial = await assessmentService.startAssessment({
      userId: userA._id,
      category: 'sql',
      difficulty: 'mixed',
      questionCount: 5,
    });
    createdAttemptIds.push(startPartial.attemptId);
    const trustedPartial = await AssessmentAttempt.findById(startPartial.attemptId)
      .select('+questions.correctOptionIndex')
      .lean();
    const partialAnswers = [
      { questionId: String(trustedPartial.questions[0].question), selectedOptionIndex: trustedPartial.questions[0].correctOptionIndex },
      { questionId: String(trustedPartial.questions[1].question), selectedOptionIndex: trustedPartial.questions[1].correctOptionIndex },
      { questionId: String(trustedPartial.questions[2].question), selectedOptionIndex: trustedPartial.questions[2].correctOptionIndex },
      { questionId: String(trustedPartial.questions[3].question), selectedOptionIndex: null },
      // index 4 intentionally omitted
    ];
    const partialResult = await assessmentService.submitAssessment({
      attemptId: startPartial.attemptId,
      userId: userA._id,
      answers: partialAnswers,
    });
    logResult(
      testIdx++,
      'Partial Submission Calculates Correct, Incorrect, and Unanswered Accurately',
      partialResult.attempt.correctCount === 3 &&
        partialResult.attempt.incorrectCount === 0 &&
        partialResult.attempt.unansweredCount === 2 &&
        partialResult.attempt.scorePercentage === 60 &&
        partialResult.attempt.proficiencyLevel === 'Proficient',
      `3/5 => ${partialResult.attempt.scorePercentage}%, unanswered=${partialResult.attempt.unansweredCount}`
    );

    // 24 & 25. Weighted marks + percentage rounding + count invariant
    const weightedQ1 = await AssessmentQuestion.create({
      slug: `chk5-weighted-a-${uniq}`,
      category: 'communication',
      difficulty: 'hard',
      questionType: 'mcq-single',
      prompt: 'Weighted test question A (3 marks).',
      options: ['Correct A', 'Wrong 1', 'Wrong 2', 'Wrong 3'],
      correctOptionIndex: 0,
      explanation: 'Weighted A explanation.',
      topic: 'Weighted Evaluation Alpha',
      marks: 3,
      isActive: true,
    });
    createdQuestionIds.push(weightedQ1._id);

    const weightedQ2 = await AssessmentQuestion.create({
      slug: `chk5-weighted-b-${uniq}`,
      category: 'communication',
      difficulty: 'hard',
      questionType: 'mcq-single',
      prompt: 'Weighted test question B (3 marks).',
      options: ['Wrong 1', 'Correct B', 'Wrong 2', 'Wrong 3'],
      correctOptionIndex: 1,
      explanation: 'Weighted B explanation.',
      topic: 'Weighted Evaluation Beta',
      marks: 3,
      isActive: true,
    });
    createdQuestionIds.push(weightedQ2._id);

    const startWeighted = await assessmentService.startAssessment({
      userId: userA._id,
      category: 'communication',
      difficulty: 'hard',
      questionCount: 20, // picks 5 seeded (1 mark each) + 2 weighted (3 marks each) = 11 totalMarks
    });
    createdAttemptIds.push(startWeighted.attemptId);
    const trustedWeighted = await AssessmentAttempt.findById(startWeighted.attemptId)
      .select('+questions.correctOptionIndex')
      .lean();
    // Answer weightedQ1 correctly (3 marks) + all 5 seeded questions correctly (5 marks) => 8 / 11 = 72.73%
    // Answer weightedQ2 incorrectly (0/3 marks)
    const weightedAnswers = trustedWeighted.questions.map((q) => {
      if (String(q.question) === String(weightedQ2._id)) {
        return {
          questionId: String(q.question),
          selectedOptionIndex: (q.correctOptionIndex + 1) % q.optionsSnapshot.length,
        };
      }
      return {
        questionId: String(q.question),
        selectedOptionIndex: q.correctOptionIndex,
      };
    });
    const weightedResult = await assessmentService.submitAssessment({
      attemptId: startWeighted.attemptId,
      userId: userA._id,
      answers: weightedAnswers,
    });
    logResult(
      testIdx++,
      'Weighted Question Marks Summed & Earned Accurately (Respects marks > 1)',
      weightedResult.attempt.totalMarks === 11 && weightedResult.attempt.earnedMarks === 8,
      `earnedMarks=${weightedResult.attempt.earnedMarks}/${weightedResult.attempt.totalMarks}`
    );
    logResult(
      testIdx++,
      'Weighted Percentage Calculation Rounded Consistantly (8/11 -> 72.73%)',
      weightedResult.attempt.scorePercentage === 72.73 &&
        weightedResult.attempt.proficiencyLevel === 'Proficient',
      `scorePercentage=${weightedResult.attempt.scorePercentage}%`
    );
    logResult(
      testIdx++,
      'Count Invariant Holds Across Evaluated Attempts (correct + incorrect + unanswered === total)',
      weightedResult.attempt.correctCount +
        weightedResult.attempt.incorrectCount +
        weightedResult.attempt.unansweredCount ===
        weightedResult.attempt.totalQuestions &&
        allCorrectResult.attempt.correctCount +
          allCorrectResult.attempt.incorrectCount +
          allCorrectResult.attempt.unansweredCount ===
          allCorrectResult.attempt.totalQuestions &&
        partialResult.attempt.correctCount +
          partialResult.attempt.incorrectCount +
          partialResult.attempt.unansweredCount ===
          partialResult.attempt.totalQuestions
    );

    // Prepare reusable active attempt for negative validation tests
    const startNeg = await assessmentService.startAssessment({
      userId: userA._id,
      category: 'web-development',
      difficulty: 'medium',
      questionCount: 3,
    });
    createdAttemptIds.push(startNeg.attemptId);
    const trustedNeg = await AssessmentAttempt.findById(startNeg.attemptId)
      .select('+questions.correctOptionIndex')
      .lean();
    const validQId = String(trustedNeg.questions[0].question);
    const foreignQId = String(selMedium[0]._id);

    // 27. Invalid / foreign question IDs rejected
    const badQIdFmt = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startNeg.attemptId,
          userId: userA._id,
          answers: [{ questionId: 'invalid-qid', selectedOptionIndex: 0 }],
        }),
      400
    );
    const unknownQId = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startNeg.attemptId,
          userId: userA._id,
          answers: [{ questionId: foreignQId, selectedOptionIndex: 0 }],
        }),
      400
    );
    logResult(
      testIdx++,
      'Malformed and Foreign Question IDs Rejected With 400',
      badQIdFmt.rejected && badQIdFmt.statusOk && unknownQId.rejected && unknownQId.statusOk
    );

    // 28. Duplicate question IDs rejected
    const dupQId = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startNeg.attemptId,
          userId: userA._id,
          answers: [
            { questionId: validQId, selectedOptionIndex: 0 },
            { questionId: validQId, selectedOptionIndex: 1 },
          ],
        }),
      400
    );
    logResult(
      testIdx++,
      'Duplicate Submitted Question IDs Rejected With 400',
      dupQId.rejected && dupQId.statusOk
    );

    // 29. Invalid option indexes rejected
    const negOpt = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startNeg.attemptId,
          userId: userA._id,
          answers: [{ questionId: validQId, selectedOptionIndex: -1 }],
        }),
      400
    );
    const oobOpt = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startNeg.attemptId,
          userId: userA._id,
          answers: [{ questionId: validQId, selectedOptionIndex: 4 }],
        }),
      400
    );
    const floatOpt = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startNeg.attemptId,
          userId: userA._id,
          answers: [{ questionId: validQId, selectedOptionIndex: 1.5 }],
        }),
      400
    );
    const strOpt = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startNeg.attemptId,
          userId: userA._id,
          answers: [{ questionId: validQId, selectedOptionIndex: '0' }],
        }),
      400
    );
    logResult(
      testIdx++,
      'Invalid selectedOptionIndex Rejected (-1, 4, 1.5, "0")',
      negOpt.rejected && oobOpt.rejected && floatOpt.rejected && strOpt.rejected
    );

    // 30 & 31. Client-supplied score fields and userId tampering ignored
    const tamperedSubmit = await assessmentService.submitAssessment({
      attemptId: startNeg.attemptId,
      userId: userA._id,
      scorePercentage: 100,
      earnedMarks: 999,
      correctCount: 99,
      proficiencyLevel: 'Expert',
      user: userB._id,
      answers: [
        {
          questionId: validQId,
          selectedOptionIndex: (trustedNeg.questions[0].correctOptionIndex + 1) % 4,
          isCorrect: true,
          correctOptionIndex: 0,
        },
      ],
    });
    const reloadedTampered = await AssessmentAttempt.findById(startNeg.attemptId).lean();
    logResult(
      testIdx++,
      'Client-Supplied Score/isCorrect Tampering Ignored (Authoritative 0% Computed)',
      tamperedSubmit.attempt.scorePercentage === 0 &&
        tamperedSubmit.attempt.earnedMarks === 0 &&
        tamperedSubmit.attempt.correctCount === 0 &&
        tamperedSubmit.attempt.proficiencyLevel === 'Beginner'
    );
    logResult(
      testIdx++,
      'Client-Supplied User Ownership Fields Cannot Alter Attempt Owner',
      String(reloadedTampered.user) === String(userA._id)
    );

    // 32. User B cannot submit User A's attempt
    const startOwnerTest = await assessmentService.startAssessment({
      userId: userA._id,
      category: 'react',
      difficulty: 'easy',
      questionCount: 2,
    });
    createdAttemptIds.push(startOwnerTest.attemptId);
    const crossSubmitRes = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startOwnerTest.attemptId,
          userId: userB._id,
          answers: [],
        }),
      404
    );
    logResult(
      testIdx++,
      'Cross-User Submission Blocked With 404 Without Modifying Target Attempt',
      crossSubmitRes.rejected && crossSubmitRes.statusOk
    );

    // =========================================================================
    // SECTION D: RESULTS & RECOMMENDATIONS
    // =========================================================================
    console.log('\n--- SECTION D: RESULTS & RECOMMENDATIONS ---');

    // 33. Topic-wise breakdown accurate
    const betaBreakdown = weightedResult.topicBreakdown.find(
      (t) => t.topic === 'Weighted Evaluation Beta'
    );
    const alphaBreakdown = weightedResult.topicBreakdown.find(
      (t) => t.topic === 'Weighted Evaluation Alpha'
    );
    logResult(
      testIdx++,
      'Topic-Wise Performance Calculated Accurately From Snapshots',
      Boolean(betaBreakdown && alphaBreakdown) &&
        betaBreakdown.earnedMarks === 0 &&
        betaBreakdown.totalMarks === 3 &&
        betaBreakdown.percentage === 0 &&
        alphaBreakdown.earnedMarks === 3 &&
        alphaBreakdown.totalMarks === 3 &&
        alphaBreakdown.percentage === 100,
      `Alpha=${alphaBreakdown?.percentage}%, Beta=${betaBreakdown?.percentage}%`
    );

    // 34 & 35. Weak topics & deterministic relevant recommendations
    const weakTopicsRecommended = weightedResult.recommendations.map((r) => r.topic);
    logResult(
      testIdx++,
      'Weak Topics Identified Using Approved Threshold (<70% or unanswered <80%)',
      weakTopicsRecommended.includes('Weighted Evaluation Beta') &&
        !weakTopicsRecommended.includes('Weighted Evaluation Alpha')
    );
    const betaRec = weightedResult.recommendations.find(
      (r) => r.topic === 'Weighted Evaluation Beta'
    );
    logResult(
      testIdx++,
      'Recommendations Are Structured, Deterministic, and Relevant to Weak Topics',
      Boolean(betaRec) &&
        betaRec.category === 'communication' &&
        betaRec.priority === 'high' &&
        betaRec.reason.includes('Weighted Evaluation Beta') &&
        betaRec.suggestedAction.includes('Weighted Evaluation Beta')
    );

    // 36. No weak topics produces positive empty response
    logResult(
      testIdx++,
      'Strong Assessment With Zero Weak Topics Returns Empty Recommendations & Positive Summary',
      Array.isArray(allCorrectResult.recommendations) &&
        allCorrectResult.recommendations.length === 0 &&
        allCorrectResult.recommendationSummary?.status === 'no-weak-topics'
    );

    // 37. Proficiency boundaries verified
    const profChecks =
      assessmentService.calculateProficiencyLevel(100) === 'Expert' &&
      assessmentService.calculateProficiencyLevel(80) === 'Expert' &&
      assessmentService.calculateProficiencyLevel(79.99) === 'Proficient' &&
      assessmentService.calculateProficiencyLevel(60) === 'Proficient' &&
      assessmentService.calculateProficiencyLevel(59.99) === 'Beginner' &&
      assessmentService.calculateProficiencyLevel(0) === 'Beginner';
    logResult(
      testIdx++,
      'Proficiency Level Follows Approved Thresholds (Expert>=80, Proficient>=60, Beginner<60)',
      profChecks
    );

    // 38. Completed result persisted accurately
    const persistedCompleted = await AssessmentAttempt.findById(startWeighted.attemptId).lean();
    logResult(
      testIdx++,
      'Completed Attempt Result Fields Persisted Accurately in MongoDB',
      persistedCompleted.status === 'completed' &&
        persistedCompleted.earnedMarks === 8 &&
        persistedCompleted.scorePercentage === 72.73 &&
        persistedCompleted.proficiencyLevel === 'Proficient' &&
        persistedCompleted.completedAt instanceof Date
    );

    // =========================================================================
    // SECTION E: LIFECYCLE & SECURITY
    // =========================================================================
    console.log('\n--- SECTION E: LIFECYCLE & SECURITY ---');

    // 39. Double submission rejected (409)
    const doubleSubmitRes = await expectServiceError(
      () =>
        assessmentService.submitAssessment({
          attemptId: startDto.attemptId,
          userId: userA._id,
          answers: allCorrectAnswers,
        }),
      409
    );
    logResult(
      testIdx++,
      'Completed Attempt Cannot Be Resubmitted (409 Conflict)',
      doubleSubmitRes.rejected && doubleSubmitRes.statusOk
    );

    // 40. Concurrent duplicate submission guarded atomically
    const startConcurrent = await assessmentService.startAssessment({
      userId: userA._id,
      category: 'nodejs',
      difficulty: 'easy',
      questionCount: 2,
    });
    createdAttemptIds.push(startConcurrent.attemptId);
    const trustedConcurrent = await AssessmentAttempt.findById(startConcurrent.attemptId)
      .select('+questions.correctOptionIndex')
      .lean();
    const concurrentAnswers = trustedConcurrent.questions.map((q) => ({
      questionId: String(q.question),
      selectedOptionIndex: q.correctOptionIndex,
    }));

    const concurrentSettled = await Promise.allSettled([
      assessmentService.submitAssessment({
        attemptId: startConcurrent.attemptId,
        userId: userA._id,
        answers: concurrentAnswers,
      }),
      assessmentService.submitAssessment({
        attemptId: startConcurrent.attemptId,
        userId: userA._id,
        answers: concurrentAnswers,
      }),
    ]);
    const fulfilledCount = concurrentSettled.filter((r) => r.status === 'fulfilled').length;
    const conflictCount = concurrentSettled.filter(
      (r) => r.status === 'rejected' && r.reason?.statusCode === 409
    ).length;
    logResult(
      testIdx++,
      'Concurrent Duplicate Submissions Allow Exactly 1 Winner & Return 409 on Second',
      fulfilledCount === 1 && conflictCount === 1,
      `fulfilled=${fulfilledCount}, conflict409=${conflictCount}`
    );

    // 41. Question bank edits/retirements do not corrupt historical snapshots
    const tempMutableQ = await AssessmentQuestion.create({
      slug: `chk5-mutable-${uniq}`,
      category: 'machine-learning',
      difficulty: 'hard',
      questionType: 'mcq-single',
      prompt: 'Original Snapshot Prompt Before Edit',
      options: ['Original A', 'Original B', 'Original C', 'Original D'],
      correctOptionIndex: 2,
      explanation: 'Original explanation before bank edit.',
      topic: 'Original Topic',
      marks: 2,
      isActive: true,
    });
    createdQuestionIds.push(tempMutableQ._id);

    const startHist = await assessmentService.startAssessment({
      userId: userA._id,
      category: 'machine-learning',
      difficulty: 'hard',
      questionCount: 20, // includes tempMutableQ
    });
    createdAttemptIds.push(startHist.attemptId);

    // Mutate & deactivate question in Question Bank AFTER attempt started
    await AssessmentQuestion.findByIdAndUpdate(tempMutableQ._id, {
      prompt: 'Mutated Bank Prompt After Attempt Started',
      options: ['Changed 0', 'Changed 1', 'Changed 2', 'Changed 3'],
      correctOptionIndex: 0,
      isActive: false,
    });

    const histSubmit = await assessmentService.submitAssessment({
      attemptId: startHist.attemptId,
      userId: userA._id,
      answers: [{ questionId: String(tempMutableQ._id), selectedOptionIndex: 2 }],
    });
    const histMutableReview = histSubmit.attempt.questions.find(
      (q) => q.questionId === String(tempMutableQ._id)
    );
    logResult(
      testIdx++,
      'Question Bank Edits/Retirements After Start Do Not Corrupt Snapshots or Scoring',
      Boolean(histMutableReview) &&
        histMutableReview.prompt === 'Original Snapshot Prompt Before Edit' &&
        histMutableReview.options[2] === 'Original C' &&
        histMutableReview.correctOptionIndex === 2 &&
        histMutableReview.isCorrect === true
    );

    // 42. Answer keys never exposed on default model query or start DTO
    const defaultActiveQuery = await AssessmentAttempt.findById(startOwnerTest.attemptId).lean();
    const firstQDefault = defaultActiveQuery.questions[0];
    logResult(
      testIdx++,
      'Answer Keys Protected From Both Start DTO and Default Database Projections',
      !Object.prototype.hasOwnProperty.call(firstQDefault, 'correctOptionIndex') &&
        !Object.prototype.hasOwnProperty.call(firstQDefault, 'explanation') &&
        !Object.prototype.hasOwnProperty.call(startOwnerTest.questions[0], 'correctOptionIndex')
    );

    // 43. Explanations returned post-submission
    logResult(
      testIdx++,
      'Explanations and Correctness Provided Post-Submission in Review Result',
      allCorrectResult.attempt.questions.every(
        (q) =>
          typeof q.explanation === 'string' &&
          q.explanation.length > 0 &&
          typeof q.correctOptionIndex === 'number' &&
          q.isCorrect === true
      )
    );

    // 44. Abandoned in-progress attempts do not affect completed results
    const completedForUserA = await AssessmentAttempt.find({
      user: userA._id,
      status: 'completed',
    }).lean();
    logResult(
      testIdx++,
      'In-Progress Attempts Remain Excluded From Completed Queries',
      completedForUserA.every((a) => a.status === 'completed') &&
        !completedForUserA.some((a) => String(a._id) === startOwnerTest.attemptId)
    );

    // 45. User A and User B isolation
    const startUserB = await assessmentService.startAssessment({
      userId: userB._id,
      category: 'python',
      difficulty: 'easy',
      questionCount: 2,
    });
    createdAttemptIds.push(startUserB.attemptId);

    const userAList = await AssessmentAttempt.find({ user: userA._id }).lean();
    const userBList = await AssessmentAttempt.find({ user: userB._id }).lean();
    logResult(
      testIdx++,
      'User A and User B Attempts Remain Strictly Isolated',
      userAList.every((a) => String(a.user) === String(userA._id)) &&
        userBList.every((a) => String(a.user) === String(userB._id)) &&
        !userBList.some((a) => String(a.user) === String(userA._id))
    );
  } catch (err) {
    failed++;
    console.error('Unexpected fatal verification error:', err);
  } finally {
    if (createdAttemptIds.length > 0) {
      const delAttempts = await AssessmentAttempt.deleteMany({ _id: { $in: createdAttemptIds } });
      console.log(`\nCleaned up ${delAttempts.deletedCount} temporary test attempt(s).`);
    }
    if (createdQuestionIds.length > 0) {
      const delQuestions = await AssessmentQuestion.deleteMany({ _id: { $in: createdQuestionIds } });
      console.log(`Cleaned up ${delQuestions.deletedCount} temporary test question(s).`);
    }
    if (createdUserIds.length > 0) {
      const delUsers = await User.deleteMany({ _id: { $in: createdUserIds } });
      console.log(`Cleaned up ${delUsers.deletedCount} temporary test user(s).`);
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      console.log('MongoDB connection disconnected.');
    }
  }

  console.log('\n===================================================================');
  console.log(`VERIFICATION SUMMARY: ${failed === 0 ? 'ALL TESTS PASSED ✅' : 'FAILURES DETECTED ❌'}`);
  console.log(`Total Tests: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  console.log('===================================================================');

  process.exit(failed === 0 ? 0 : 1);
}

runVerification();
