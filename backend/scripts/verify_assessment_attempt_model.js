const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const AssessmentAttempt = require('../src/models/AssessmentAttempt');
const AssessmentQuestion = require('../src/models/AssessmentQuestion');
const User = require('../src/models/User');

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

async function expectValidationRejects(buildDoc) {
  try {
    const doc = new AssessmentAttempt(buildDoc());
    await doc.validate();
    return { rejected: false, error: null };
  } catch (err) {
    return { rejected: true, error: err };
  }
}

function buildQuestionSnapshot(qDoc, overrides = {}) {
  return {
    question: qDoc ? qDoc._id : new mongoose.Types.ObjectId(),
    promptSnapshot: qDoc ? qDoc.prompt : 'What is the time complexity of dictionary key lookup in Python?',
    optionsSnapshot: qDoc
      ? [...qDoc.options]
      : ['O(1) average', 'O(log n)', 'O(n)', 'O(n log n)'],
    topicSnapshot: qDoc ? qDoc.topic : 'Data Structures',
    difficultySnapshot: qDoc ? qDoc.difficulty : 'easy',
    marks: qDoc ? qDoc.marks : 1,
    selectedOptionIndex: null,
    correctOptionIndex: qDoc ? qDoc.correctOptionIndex : 0,
    isCorrect: null,
    explanation: qDoc ? qDoc.explanation : 'Hash tables support O(1) average key lookup.',
    ...overrides,
  };
}

async function runVerification() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/ResuPrep';
  const createdAttemptIds = [];
  const createdUserIds = [];

  console.log('===================================================================');
  console.log('  RESUPREP - PHASE 6 CHECKPOINT 4: ASSESSMENT ATTEMPT VERIFICATION ');
  console.log('===================================================================\n');

  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(mongoUri);
    console.log(`MongoDB Connected: ${mongoose.connection.host}\n`);

    await AssessmentAttempt.syncIndexes();

    // Fetch two real seeded questions (fallback to synthetic refs only if bank empty)
    const seededQuestions = await AssessmentQuestion.find({ isActive: true, category: 'python' })
      .limit(2)
      .select('+correctOptionIndex +explanation');

    const q1 = seededQuestions[0] || null;
    const q2 = seededQuestions[1] || null;

    // Create isolated test users for FK, persistence, and isolation tests
    const uniq = Date.now();
    const userA = await User.create({
      name: 'Checkpoint4 User A',
      email: `chk4_user_a_${uniq}@resuprep.test`,
      password: 'Password123!',
    });
    createdUserIds.push(userA._id);

    const userB = await User.create({
      name: 'Checkpoint4 User B',
      email: `chk4_user_b_${uniq}@resuprep.test`,
      password: 'Password123!',
    });
    createdUserIds.push(userB._id);

    let testIdx = 1;

    const makeValidInProgress = (overrides = {}) => ({
      user: userA._id,
      category: 'python',
      difficulty: 'mixed',
      status: 'in-progress',
      questions: [
        buildQuestionSnapshot(q1),
        buildQuestionSnapshot(q2),
      ],
      totalQuestions: 2,
      totalMarks: 2,
      ...overrides,
    });

    const makeValidCompleted = (overrides = {}) => ({
      user: userA._id,
      category: 'python',
      difficulty: 'easy',
      status: 'completed',
      questions: [
        buildQuestionSnapshot(q1, {
          selectedOptionIndex: q1 ? q1.correctOptionIndex : 0,
          isCorrect: true,
        }),
        buildQuestionSnapshot(q2, {
          selectedOptionIndex: q2 ? ((q2.correctOptionIndex + 1) % q2.options.length) : 1,
          isCorrect: false,
        }),
      ],
      totalQuestions: 2,
      totalMarks: 2,
      earnedMarks: 1,
      correctCount: 1,
      incorrectCount: 1,
      unansweredCount: 0,
      scorePercentage: 50,
      proficiencyLevel: 'Beginner',
      startedAt: new Date(Date.now() - 45000),
      completedAt: new Date(),
      durationSeconds: 45,
      ...overrides,
    });

    // =========================================================================
    // SECTION A: SCHEMA VALIDATION
    // =========================================================================
    console.log('--- SECTION A: SCHEMA VALIDATION ---');

    // 1. Valid in-progress attempt
    let errInProgress = null;
    const docInProgress = new AssessmentAttempt(makeValidInProgress());
    try {
      await docInProgress.validate();
    } catch (err) {
      errInProgress = err;
    }
    logResult(
      testIdx++,
      'Valid In-Progress Attempt Passes Validation With Safe Defaults',
      errInProgress === null &&
        docInProgress.status === 'in-progress' &&
        docInProgress.scorePercentage === 0 &&
        docInProgress.proficiencyLevel === null &&
        docInProgress.completedAt === null,
      `status=${docInProgress.status}, score=${docInProgress.scorePercentage}, level=${docInProgress.proficiencyLevel}`
    );

    // 2. Valid completed attempt
    let errCompleted = null;
    const docCompleted = new AssessmentAttempt(makeValidCompleted());
    try {
      await docCompleted.validate();
    } catch (err) {
      errCompleted = err;
    }
    logResult(
      testIdx++,
      'Valid Completed Attempt Passes Validation',
      errCompleted === null &&
        docCompleted.status === 'completed' &&
        docCompleted.proficiencyLevel === 'Beginner' &&
        docCompleted.completedAt instanceof Date,
      `score=${docCompleted.scorePercentage}%, level=${docCompleted.proficiencyLevel}`
    );

    // 3. Missing user rejected
    const missingUserRes = await expectValidationRejects(() => {
      const data = makeValidInProgress();
      delete data.user;
      return data;
    });
    logResult(
      testIdx++,
      'Missing User Reference Rejected',
      missingUserRes.rejected && Boolean(missingUserRes.error?.errors?.user),
      missingUserRes.error?.errors?.user?.message || ''
    );

    // 4. Invalid user ObjectId rejected
    const badUserRes = await expectValidationRejects(() =>
      makeValidInProgress({ user: 'not-a-valid-object-id' })
    );
    logResult(
      testIdx++,
      'Malformed User Reference Rejected',
      badUserRes.rejected && Boolean(badUserRes.error?.errors?.user)
    );

    // 5. Invalid category rejected
    const badCategoryRes = await expectValidationRejects(() =>
      makeValidInProgress({ category: 'rust' })
    );
    logResult(
      testIdx++,
      'Invalid Category Rejected ("rust")',
      badCategoryRes.rejected && Boolean(badCategoryRes.error?.errors?.category)
    );

    // 6. Invalid difficulty rejected
    const badDifficultyRes = await expectValidationRejects(() =>
      makeValidInProgress({ difficulty: 'extreme' })
    );
    logResult(
      testIdx++,
      'Invalid Attempt Difficulty Rejected ("extreme")',
      badDifficultyRes.rejected && Boolean(badDifficultyRes.error?.errors?.difficulty)
    );

    // 7. Invalid status rejected
    const badStatusRes = await expectValidationRejects(() =>
      makeValidInProgress({ status: 'abandoned' })
    );
    logResult(
      testIdx++,
      'Invalid Attempt Status Rejected ("abandoned")',
      badStatusRes.rejected && Boolean(badStatusRes.error?.errors?.status)
    );

    // 8. Empty question array rejected
    const emptyQuestionsRes = await expectValidationRejects(() =>
      makeValidInProgress({ questions: [] })
    );
    logResult(
      testIdx++,
      'Empty Question Array Rejected',
      emptyQuestionsRes.rejected
    );

    // 9. Missing question reference inside snapshot rejected
    const missingQRefRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { question: undefined })],
        totalQuestions: 1,
        totalMarks: 1,
      })
    );
    logResult(
      testIdx++,
      'Missing Snapshot Question Reference Rejected',
      missingQRefRes.rejected
    );

    // 10. Invalid question reference inside snapshot rejected
    const badQRefRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { question: 'bad-id-123' })],
        totalQuestions: 1,
        totalMarks: 1,
      })
    );
    logResult(
      testIdx++,
      'Invalid Snapshot Question Reference Rejected',
      badQRefRes.rejected
    );

    // 11. Invalid selectedOptionIndex rejected (negative, float, out-of-bounds)
    const negSelRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { selectedOptionIndex: -1 })],
        totalQuestions: 1,
        totalMarks: 1,
      })
    );
    const floatSelRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { selectedOptionIndex: 1.5 })],
        totalQuestions: 1,
        totalMarks: 1,
      })
    );
    const oobSelRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { selectedOptionIndex: 4 })],
        totalQuestions: 1,
        totalMarks: 1,
      })
    );
    logResult(
      testIdx++,
      'Invalid selectedOptionIndex Rejected (-1, 1.5, out-of-bounds 4)',
      negSelRes.rejected && floatSelRes.rejected && oobSelRes.rejected,
      `neg=${negSelRes.rejected}, float=${floatSelRes.rejected}, oob=${oobSelRes.rejected}`
    );

    // 12. Snapshot difficulty cannot be "mixed"
    const mixedSnapRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { difficultySnapshot: 'mixed' })],
        totalQuestions: 1,
        totalMarks: 1,
      })
    );
    logResult(
      testIdx++,
      'Snapshot difficultySnapshot Rejects "mixed"',
      mixedSnapRes.rejected
    );

    // 13. Invalid marks rejected (0, -2, NaN)
    const zeroMarksRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { marks: 0 })],
        totalQuestions: 1,
        totalMarks: 0,
      })
    );
    const negMarksRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { marks: -2 })],
        totalQuestions: 1,
        totalMarks: 0,
      })
    );
    const nanMarksRes = await expectValidationRejects(() =>
      makeValidInProgress({
        questions: [buildQuestionSnapshot(q1, { marks: Number.NaN })],
        totalQuestions: 1,
        totalMarks: 1,
      })
    );
    logResult(
      testIdx++,
      'Invalid Snapshot Marks Rejected (0, -2, NaN)',
      zeroMarksRes.rejected && negMarksRes.rejected && nanMarksRes.rejected,
      `zero=${zeroMarksRes.rejected}, neg=${negMarksRes.rejected}, NaN=${nanMarksRes.rejected}`
    );

    // 14. Negative count rejection
    const negCountRes = await expectValidationRejects(() =>
      makeValidCompleted({ correctCount: -1, incorrectCount: 3 })
    );
    logResult(
      testIdx++,
      'Negative Count Rejected (correctCount: -1)',
      negCountRes.rejected
    );

    // 15. Invalid scorePercentage rejected (< 0, > 100)
    const lowPctRes = await expectValidationRejects(() =>
      makeValidCompleted({ scorePercentage: -5 })
    );
    const highPctRes = await expectValidationRejects(() =>
      makeValidCompleted({ scorePercentage: 105 })
    );
    logResult(
      testIdx++,
      'Invalid scorePercentage Rejected (-5, 105)',
      lowPctRes.rejected && highPctRes.rejected,
      `low=${lowPctRes.rejected}, high=${highPctRes.rejected}`
    );

    // 16. Invalid earnedMarks rejected (< 0 and > totalMarks)
    const negEarnedRes = await expectValidationRejects(() =>
      makeValidCompleted({ earnedMarks: -1 })
    );
    const overEarnedRes = await expectValidationRejects(() =>
      makeValidCompleted({ earnedMarks: 3, totalMarks: 2 })
    );
    logResult(
      testIdx++,
      'Invalid earnedMarks Rejected (negative and > totalMarks)',
      negEarnedRes.rejected && overEarnedRes.rejected,
      `neg=${negEarnedRes.rejected}, over=${overEarnedRes.rejected}`
    );

    // 17. Completed attempt without completedAt rejected
    const missingCompletedAtRes = await expectValidationRejects(() =>
      makeValidCompleted({ completedAt: null })
    );
    logResult(
      testIdx++,
      'Completed Attempt Without completedAt Rejected',
      missingCompletedAtRes.rejected
    );

    // 18. In-progress attempt with completedAt rejected
    const inProgressWithCompletedAtRes = await expectValidationRejects(() =>
      makeValidInProgress({ completedAt: new Date() })
    );
    logResult(
      testIdx++,
      'In-Progress Attempt With completedAt Rejected',
      inProgressWithCompletedAtRes.rejected
    );

    // 19. Completed attempt count consistency enforced
    const countMismatchRes = await expectValidationRejects(() =>
      makeValidCompleted({
        totalQuestions: 2,
        correctCount: 1,
        incorrectCount: 0,
        unansweredCount: 0,
      })
    );
    logResult(
      testIdx++,
      'Completed Attempt Count Consistency Enforced (1+0+0 != 2 rejected)',
      countMismatchRes.rejected
    );

    // 20. Completed attempt requires non-null proficiencyLevel
    const nullProficiencyRes = await expectValidationRejects(() =>
      makeValidCompleted({ proficiencyLevel: null })
    );
    logResult(
      testIdx++,
      'Completed Attempt With Null proficiencyLevel Rejected',
      nullProficiencyRes.rejected
    );

    // =========================================================================
    // SECTION B: PERSISTENCE & ANSWER SECURITY
    // =========================================================================
    console.log('\n--- SECTION B: PERSISTENCE & ANSWER SECURITY ---');

    const customStartedAt = new Date('2026-12-20T10:00:00.000Z');
    const customCompletedAt = new Date('2026-12-20T10:02:15.000Z');

    const savedInProgress = await AssessmentAttempt.create(
      makeValidInProgress({
        startedAt: customStartedAt,
      })
    );
    createdAttemptIds.push(savedInProgress._id);

    const savedCompleted = await AssessmentAttempt.create(
      makeValidCompleted({
        startedAt: customStartedAt,
        completedAt: customCompletedAt,
        durationSeconds: 135,
      })
    );
    createdAttemptIds.push(savedCompleted._id);

    // 21. Attempt saves to MongoDB with timestamps
    logResult(
      testIdx++,
      'Attempts Persist to MongoDB With Separate startedAt and Timestamps',
      Boolean(savedInProgress._id) &&
        savedInProgress.createdAt instanceof Date &&
        savedInProgress.updatedAt instanceof Date &&
        savedInProgress.startedAt.getTime() === customStartedAt.getTime(),
      `_id=${savedInProgress._id}, createdAt=${savedInProgress.createdAt.toISOString()}`
    );

    // 22. User reference persists and populates
    const reloaded = await AssessmentAttempt.findById(savedCompleted._id).populate('user', 'email name');
    logResult(
      testIdx++,
      'User Reference Persists and Resolves Correctly',
      reloaded && reloaded.user && String(reloaded.user._id) === String(userA._id),
      `userId=${reloaded?.user?._id}, email=${reloaded?.user?.email}`
    );

    // 23. Question references persist
    const q1RefPersisted =
      reloaded &&
      reloaded.questions.length === 2 &&
      String(reloaded.questions[0].question) === String(q1 ? q1._id : savedCompleted.questions[0].question);
    logResult(
      testIdx++,
      'Question ObjectId References Persist Accurately',
      q1RefPersisted,
      `q1Ref=${reloaded?.questions?.[0]?.question}`
    );

    // 24. Snapshots persist independently
    const snap = reloaded?.questions?.[0];
    logResult(
      testIdx++,
      'Question Snapshots Persist Prompt, Options, Topic, Difficulty, and Marks',
      Boolean(snap) &&
        typeof snap.promptSnapshot === 'string' &&
        Array.isArray(snap.optionsSnapshot) &&
        snap.optionsSnapshot.length >= 2 &&
        typeof snap.topicSnapshot === 'string' &&
        ['easy', 'medium', 'hard'].includes(snap.difficultySnapshot) &&
        snap.marks === 1,
      `topic=${snap?.topicSnapshot}, difficulty=${snap?.difficultySnapshot}, opts=${snap?.optionsSnapshot?.length}`
    );

    // 25. Submitted answers persist
    logResult(
      testIdx++,
      'Submitted Answer Indexes Persist Accurately',
      reloaded.questions[0].selectedOptionIndex === (q1 ? q1.correctOptionIndex : 0) &&
        reloaded.questions[1].selectedOptionIndex === (q2 ? ((q2.correctOptionIndex + 1) % q2.options.length) : 1),
      `q1Selected=${reloaded.questions[0].selectedOptionIndex}, q2Selected=${reloaded.questions[1].selectedOptionIndex}`
    );

    // 26. Score fields persist accurately
    logResult(
      testIdx++,
      'Score Fields Persist Accurately (Marks, Counts, Percentage, Proficiency)',
      reloaded.totalQuestions === 2 &&
        reloaded.totalMarks === 2 &&
        reloaded.earnedMarks === 1 &&
        reloaded.correctCount === 1 &&
        reloaded.incorrectCount === 1 &&
        reloaded.unansweredCount === 0 &&
        reloaded.scorePercentage === 50 &&
        reloaded.proficiencyLevel === 'Beginner' &&
        reloaded.durationSeconds === 135 &&
        reloaded.completedAt.getTime() === customCompletedAt.getTime(),
      `earned=${reloaded.earnedMarks}/${reloaded.totalMarks}, pct=${reloaded.scorePercentage}%, level=${reloaded.proficiencyLevel}`
    );

    // 27. Security: Default query does NOT expose correctOptionIndex or explanation
    const defaultFetched = await AssessmentAttempt.findById(savedInProgress._id).lean();
    const firstDefaultQ = defaultFetched?.questions?.[0] || {};
    logResult(
      testIdx++,
      'Default Query Excludes Sensitive correctOptionIndex and explanation (select: false)',
      !Object.prototype.hasOwnProperty.call(firstDefaultQ, 'correctOptionIndex') &&
        !Object.prototype.hasOwnProperty.call(firstDefaultQ, 'explanation'),
      `hasCorrect=${Object.prototype.hasOwnProperty.call(firstDefaultQ, 'correctOptionIndex')}, hasExplanation=${Object.prototype.hasOwnProperty.call(firstDefaultQ, 'explanation')}`
    );

    // 28. Trusted explicit query retrieves correctOptionIndex and explanation
    const trustedFetched = await AssessmentAttempt.findById(savedInProgress._id)
      .select('+questions.correctOptionIndex +questions.explanation')
      .lean();
    const firstTrustedQ = trustedFetched?.questions?.[0] || {};
    logResult(
      testIdx++,
      'Explicit Server Query Can Retrieve Protected Answer Keys and Explanations',
      typeof firstTrustedQ.correctOptionIndex === 'number' &&
        typeof firstTrustedQ.explanation === 'string' &&
        firstTrustedQ.explanation.length > 0,
      `correctIndex=${firstTrustedQ.correctOptionIndex}, explanationLen=${firstTrustedQ.explanation?.length}`
    );

    // =========================================================================
    // SECTION C: USER ISOLATION
    // =========================================================================
    console.log('\n--- SECTION C: USER ISOLATION ---');

    const userBAttempt = await AssessmentAttempt.create(
      makeValidCompleted({
        user: userB._id,
        category: 'javascript',
      })
    );
    createdAttemptIds.push(userBAttempt._id);

    // 29. User A queries return only User A attempts
    const userAAttempts = await AssessmentAttempt.find({ user: userA._id }).lean();
    const onlyUserA =
      userAAttempts.length === 2 &&
      userAAttempts.every((a) => String(a.user) === String(userA._id));
    logResult(
      testIdx++,
      'User A Attempts Retrieved Using User A Scoped Query',
      onlyUserA,
      `User A count=${userAAttempts.length}`
    );

    // 30. User B query cannot access User A attempt
    const crossRead = await AssessmentAttempt.findOne({
      _id: savedCompleted._id,
      user: userB._id,
    }).lean();
    const userBAttempts = await AssessmentAttempt.find({ user: userB._id }).lean();
    const noCrossLeak =
      crossRead === null &&
      userBAttempts.length === 1 &&
      String(userBAttempts[0]._id) === String(userBAttempt._id);
    logResult(
      testIdx++,
      'User B Scoped Query Never Returns User A Attempts',
      noCrossLeak,
      `crossRead=${crossRead}, userBCount=${userBAttempts.length}`
    );

    // 31. Ownership remains bound to original user
    const verifyOwner = await AssessmentAttempt.findById(savedCompleted._id).lean();
    logResult(
      testIdx++,
      'Attempt Ownership Remains Bound to Original User',
      Boolean(verifyOwner) && String(verifyOwner.user) === String(userA._id),
      `owner=${verifyOwner?.user}`
    );

    // =========================================================================
    // SECTION D: INDEX VERIFICATION
    // =========================================================================
    console.log('\n--- SECTION D: INDEX VERIFICATION ---');

    const indexes = await AssessmentAttempt.collection.indexes();
    const indexKeyStrings = indexes.map((idx) => JSON.stringify(idx.key));

    const hasUserCreatedAt = indexKeyStrings.includes(JSON.stringify({ user: 1, createdAt: -1 }));
    logResult(
      testIdx++,
      'Compound Index Exists: { user: 1, createdAt: -1 }',
      hasUserCreatedAt,
      JSON.stringify({ user: 1, createdAt: -1 })
    );

    const hasUserStatusCompletedAt = indexKeyStrings.includes(
      JSON.stringify({ user: 1, status: 1, completedAt: -1 })
    );
    logResult(
      testIdx++,
      'Compound Index Exists: { user: 1, status: 1, completedAt: -1 }',
      hasUserStatusCompletedAt,
      JSON.stringify({ user: 1, status: 1, completedAt: -1 })
    );

    const hasUserCategoryStatus = indexKeyStrings.includes(
      JSON.stringify({ user: 1, category: 1, status: 1 })
    );
    logResult(
      testIdx++,
      'Compound Index Exists: { user: 1, category: 1, status: 1 }',
      hasUserCategoryStatus,
      JSON.stringify({ user: 1, category: 1, status: 1 })
    );

    const noRedundantUserIndex =
      indexes.length === 4 && !indexKeyStrings.includes(JSON.stringify({ user: 1 }));
    logResult(
      testIdx++,
      'Exact Index Set Verified (No Speculative or Redundant Single-Field User Index)',
      noRedundantUserIndex,
      `Indexes (${indexes.length}): ${indexes.map((i) => i.name).join(', ')}`
    );
  } catch (err) {
    failed++;
    console.error('Unexpected fatal verification error:', err);
  } finally {
    if (createdAttemptIds.length > 0) {
      const delAttempts = await AssessmentAttempt.deleteMany({ _id: { $in: createdAttemptIds } });
      console.log(`\nCleaned up ${delAttempts.deletedCount} temporary test attempt(s).`);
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
