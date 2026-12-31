/**
 * ResuPrep - Phase 6 Checkpoint 6: Assessment API Integration Verification Suite
 * Tests live Express routes, middleware (protect/optionalAuth/validate), Joi schemas,
 * controller logic, MongoDB persistence, concurrency protection, and IDOR isolation.
 */

const path = require('path');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/models/User');
const AssessmentQuestion = require('../src/models/AssessmentQuestion');
const AssessmentAttempt = require('../src/models/AssessmentAttempt');

let passed = 0;
let failed = 0;

function record(id, title, condition, detail = '') {
  const num = String(id).padStart(2, '0');
  if (condition) {
    passed++;
    console.log(`[TEST ${num}] ✅ PASS: ${title}`);
    if (detail) console.log(`   └─ ${detail}`);
  } else {
    failed++;
    console.error(`[TEST ${num}] ❌ FAIL: ${title}`);
    if (detail) console.error(`   └─ ${detail}`);
  }
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  return { status: res.status, body };
}

async function runVerification() {
  console.log('===================================================================');
  console.log('   RESUPREP - PHASE 6 CHECKPOINT 6: ASSESSMENT API VERIFICATION    ');
  console.log('===================================================================\n');

  console.log('Connecting to MongoDB...');
  await connectDB();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1/assessments`;
  console.log(`Live Express test server active at: ${baseUrl}\n`);

  const createdUserIds = [];
  const createdAttemptIds = [];

  try {
    const uniq = Date.now();
    const userA = await User.create({
      name: 'Chk6 User A',
      email: `chk6_user_a_${uniq}@resuprep.test`,
      password: 'Password123!',
    });
    createdUserIds.push(userA._id);

    const userB = await User.create({
      name: 'Chk6 User B',
      email: `chk6_user_b_${uniq}@resuprep.test`,
      password: 'Password123!',
    });
    createdUserIds.push(userB._id);

    const userC = await User.create({
      name: 'Chk6 User C Empty',
      email: `chk6_user_c_${uniq}@resuprep.test`,
      password: 'Password123!',
    });
    createdUserIds.push(userC._id);

    const userD = await User.create({
      name: 'Chk6 User D Strong',
      email: `chk6_user_d_${uniq}@resuprep.test`,
      password: 'Password123!',
    });
    createdUserIds.push(userD._id);

    const tokenA = jwt.sign({ id: userA._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const tokenB = jwt.sign({ id: userB._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const tokenC = jwt.sign({ id: userC._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const tokenD = jwt.sign({ id: userD._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

    const authHeaders = (token) => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    });

    let testId = 1;

    // =========================================================================
    // GROUP A: CATEGORY API
    // =========================================================================
    console.log('--- GROUP A: CATEGORY API ---');

    // 1. Returns 200
    const catRes = await apiRequest(`${baseUrl}/categories`);
    record(
      testId++,
      'GET /categories Returns HTTP 200 With Standard Envelope',
      catRes.status === 200 &&
        catRes.body?.success === true &&
        Array.isArray(catRes.body?.data?.categories),
      `status=${catRes.status}, categories=${catRes.body?.data?.categories?.length}`
    );

    // 2. All 8 approved categories returned
    const returnedSlugs = (catRes.body?.data?.categories || []).map((c) => c.slug);
    const expectedSlugs = [
      'python',
      'machine-learning',
      'sql',
      'web-development',
      'communication',
      'javascript',
      'react',
      'nodejs',
    ];
    record(
      testId++,
      'All 8 Approved Categories Present With Metadata and Supported Difficulties',
      expectedSlugs.every((s) => returnedSlugs.includes(s)) &&
        catRes.body.data.categories.every(
          (c) =>
            c.name &&
            Array.isArray(c.supportedDifficulties) &&
            c.supportedDifficulties.length === 3
        )
    );

    // 3. Difficulty counts match live seeded DB
    const pyCat = catRes.body.data.categories.find((c) => c.slug === 'python');
    record(
      testId++,
      'Live Difficulty Counts Match Seeded Question Bank (5/5/5 = 15)',
      pyCat &&
        pyCat.totalQuestions === 15 &&
        pyCat.difficultyCounts?.easy === 5 &&
        pyCat.difficultyCounts?.medium === 5 &&
        pyCat.difficultyCounts?.hard === 5,
      `python=${JSON.stringify(pyCat?.difficultyCounts)}, total=${pyCat?.totalQuestions}`
    );

    // 4. Empty question bank handled gracefully
    const origAgg = AssessmentQuestion.aggregate;
    let emptyCatRes;
    try {
      AssessmentQuestion.aggregate = async () => [];
      emptyCatRes = await apiRequest(`${baseUrl}/categories`);
    } finally {
      AssessmentQuestion.aggregate = origAgg;
    }
    const emptyPy = emptyCatRes.body?.data?.categories?.find((c) => c.slug === 'python');
    record(
      testId++,
      'Empty Question Bank Returns Zeroed Category Counts Cleanly',
      emptyCatRes.status === 200 &&
        emptyPy?.totalQuestions === 0 &&
        emptyPy?.difficultyCounts?.easy === 0 &&
        emptyPy?.difficultyCounts?.medium === 0 &&
        emptyPy?.difficultyCounts?.hard === 0
    );

    // 5. No answer keys or explanations exposed
    const catJsonStr = JSON.stringify(catRes.body);
    record(
      testId++,
      'GET /categories Never Exposes Answer Keys or Explanations',
      !catJsonStr.includes('correctOptionIndex') && !catJsonStr.includes('explanation')
    );

    // =========================================================================
    // GROUP B: AUTHENTICATION
    // =========================================================================
    console.log('\n--- GROUP B: AUTHENTICATION ---');

    const fakeObjId = '66f100000000000000000999';
    const unauthChecks = await Promise.all([
      apiRequest(`${baseUrl}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'python' }),
      }),
      apiRequest(`${baseUrl}/${fakeObjId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: [] }),
      }),
      apiRequest(`${baseUrl}/history`),
      apiRequest(`${baseUrl}/history/${fakeObjId}`),
      apiRequest(`${baseUrl}/history/${fakeObjId}`, { method: 'DELETE' }),
      apiRequest(`${baseUrl}/analytics`),
      apiRequest(`${baseUrl}/recommendations`),
    ]);
    record(
      testId++,
      'All 7 User-Scoped Assessment Endpoints Reject Unauthenticated Requests (HTTP 401)',
      unauthChecks.every((r) => r.status === 401 && r.body?.success === false),
      `statuses=${unauthChecks.map((r) => r.status).join(',')}`
    );

    const cookieAuthHistory = await apiRequest(`${baseUrl}/history`, {
      headers: { Cookie: `token=${tokenA}` },
    });
    record(
      testId++,
      'Authenticated User Can Access Protected Endpoints (Cookie & Bearer)',
      cookieAuthHistory.status === 200 && cookieAuthHistory.body?.success === true
    );

    // =========================================================================
    // GROUP C: START API
    // =========================================================================
    console.log('\n--- GROUP C: START API ---');

    // 8. Valid start returns 201 (and ignores injected client userId)
    const startResA1 = await apiRequest(`${baseUrl}/start`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        category: 'python',
        difficulty: 'easy',
        questionCount: 5,
        userId: String(userB._id),
      }),
    });
    const attemptIdA1 = startResA1.body?.data?.attempt?.attemptId;
    if (attemptIdA1) createdAttemptIds.push(attemptIdA1);

    record(
      testId++,
      'POST /start Valid Request Returns HTTP 201 With Safe Attempt DTO',
      startResA1.status === 201 &&
        startResA1.body?.success === true &&
        Boolean(attemptIdA1) &&
        startResA1.body?.data?.attempt?.questions?.length === 5,
      `status=${startResA1.status}, attemptId=${attemptIdA1}`
    );

    // 9. Attempt persisted in MongoDB under req.user._id
    const dbAttemptA1 = await AssessmentAttempt.findById(attemptIdA1)
      .select('+questions.correctOptionIndex +questions.explanation')
      .lean();
    record(
      testId++,
      'Started Attempt Persisted in MongoDB Owned strictly by Authenticated req.user._id',
      Boolean(dbAttemptA1) &&
        String(dbAttemptA1.user) === String(userA._id) &&
        dbAttemptA1.status === 'in-progress'
    );

    // 10. Start response omits answer keys, explanations, and correctness
    const startJson = JSON.stringify(startResA1.body);
    record(
      testId++,
      'POST /start Response Never Exposes Answer Keys, Explanations, or isCorrect',
      !startJson.includes('correctOptionIndex') &&
        !startJson.includes('correctOptionIndexes') &&
        !startJson.includes('explanation') &&
        !startJson.includes('isCorrect')
    );

    // 11, 12, 13. Validation rejections on /start
    const badCatRes = await apiRequest(`${baseUrl}/start`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ category: 'ruby', difficulty: 'easy', questionCount: 5 }),
    });
    record(
      testId++,
      'POST /start Invalid Category Rejected With HTTP 400',
      badCatRes.status === 400 && badCatRes.body?.success === false
    );

    const badDiffRes = await apiRequest(`${baseUrl}/start`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ category: 'python', difficulty: 'legendary', questionCount: 5 }),
    });
    record(
      testId++,
      'POST /start Invalid Difficulty Rejected With HTTP 400',
      badDiffRes.status === 400 && badDiffRes.body?.success === false
    );

    const badCountChecks = await Promise.all([
      apiRequest(`${baseUrl}/start`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ category: 'python', questionCount: 0 }),
      }),
      apiRequest(`${baseUrl}/start`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ category: 'python', questionCount: 25 }),
      }),
      apiRequest(`${baseUrl}/start`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ category: 'python', questionCount: '5' }),
      }),
    ]);
    record(
      testId++,
      'POST /start Invalid Question Counts (0, 25, "5") Rejected With HTTP 400',
      badCountChecks.every((r) => r.status === 400)
    );

    // 14. No available questions handled with 404
    let noAvailRes;
    try {
      AssessmentQuestion.aggregate = async () => [];
      noAvailRes = await apiRequest(`${baseUrl}/start`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ category: 'python', difficulty: 'easy', questionCount: 5 }),
      });
    } finally {
      AssessmentQuestion.aggregate = origAgg;
    }
    record(
      testId++,
      'POST /start With Zero Available Questions Returns Clean HTTP 404',
      noAvailRes.status === 404 && noAvailRes.body?.success === false,
      noAvailRes.body?.message
    );

    // =========================================================================
    // GROUP D: SUBMISSION API
    // =========================================================================
    console.log('\n--- GROUP D: SUBMISSION API ---');

    // Partial mixed submission on attemptA1: 3 correct, 1 wrong, 1 explicit null -> 60% Proficient
    const partialAnswersA1 = [
      {
        questionId: String(dbAttemptA1.questions[0].question),
        selectedOptionIndex: dbAttemptA1.questions[0].correctOptionIndex,
      },
      {
        questionId: String(dbAttemptA1.questions[1].question),
        selectedOptionIndex: dbAttemptA1.questions[1].correctOptionIndex,
      },
      {
        questionId: String(dbAttemptA1.questions[2].question),
        selectedOptionIndex: dbAttemptA1.questions[2].correctOptionIndex,
      },
      {
        questionId: String(dbAttemptA1.questions[3].question),
        selectedOptionIndex: (dbAttemptA1.questions[3].correctOptionIndex + 1) % 4,
      },
      {
        questionId: String(dbAttemptA1.questions[4].question),
        selectedOptionIndex: null,
      },
    ];

    const submitResA1 = await apiRequest(`${baseUrl}/${attemptIdA1}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ answers: partialAnswersA1, durationSeconds: 110 }),
    });

    // 15. Returns 200
    record(
      testId++,
      'POST /:id/submit Valid Submission Returns HTTP 200',
      submitResA1.status === 200 && submitResA1.body?.success === true
    );

    // 16. Server-generated score persisted in DB
    const dbAfterSubmitA1 = await AssessmentAttempt.findById(attemptIdA1).lean();
    record(
      testId++,
      'Server-Generated Score & Proficiency Persisted Accurately in MongoDB',
      dbAfterSubmitA1.status === 'completed' &&
        dbAfterSubmitA1.scorePercentage === 60 &&
        dbAfterSubmitA1.proficiencyLevel === 'Proficient' &&
        dbAfterSubmitA1.durationSeconds === 110
    );

    // 17 & 18. Correct, incorrect, unanswered counts accurate
    record(
      testId++,
      'Correct and Incorrect Counts Accurate (3 correct, 1 incorrect)',
      submitResA1.body?.data?.attempt?.correctCount === 3 &&
        submitResA1.body?.data?.attempt?.incorrectCount === 1
    );
    record(
      testId++,
      'Unanswered Questions Handled Accurately (1 unanswered)',
      submitResA1.body?.data?.attempt?.unansweredCount === 1
    );

    // Start second attempt A2 to test score tampering, invalid inputs, concurrency
    const startResA2 = await apiRequest(`${baseUrl}/start`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ category: 'javascript', difficulty: 'medium', questionCount: 4 }),
    });
    const attemptIdA2 = startResA2.body?.data?.attempt?.attemptId;
    if (attemptIdA2) createdAttemptIds.push(attemptIdA2);
    const dbAttemptA2 = await AssessmentAttempt.findById(attemptIdA2)
      .select('+questions.correctOptionIndex')
      .lean();

    // 19. Client-supplied score tampering stripped/ignored
    const startResTamper = await apiRequest(`${baseUrl}/start`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ category: 'sql', difficulty: 'easy', questionCount: 3 }),
    });
    const attemptIdTamper = startResTamper.body?.data?.attempt?.attemptId;
    if (attemptIdTamper) createdAttemptIds.push(attemptIdTamper);
    const dbTamper = await AssessmentAttempt.findById(attemptIdTamper)
      .select('+questions.correctOptionIndex')
      .lean();

    const tamperSubmitRes = await apiRequest(`${baseUrl}/${attemptIdTamper}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        userId: String(userB._id),
        scorePercentage: 100,
        earnedMarks: 999,
        correctCount: 99,
        proficiencyLevel: 'Expert',
        answers: [
          {
            questionId: String(dbTamper.questions[0].question),
            selectedOptionIndex: (dbTamper.questions[0].correctOptionIndex + 1) % 4,
            isCorrect: true,
            correctOptionIndex: 0,
          },
        ],
      }),
    });
    record(
      testId++,
      'Client-Supplied Score & Ownership Tampering Ignored (Authoritative 0% Computed)',
      tamperSubmitRes.status === 200 &&
        tamperSubmitRes.body?.data?.attempt?.scorePercentage === 0 &&
        tamperSubmitRes.body?.data?.attempt?.earnedMarks === 0 &&
        tamperSubmitRes.body?.data?.attempt?.proficiencyLevel === 'Beginner'
    );

    // 20, 21, 22. Invalid question IDs, option indexes, duplicate IDs on active A2
    const foreignQId = String(dbAttemptA1.questions[0].question);
    const a2Q0 = String(dbAttemptA2.questions[0].question);

    const foreignSubmitRes = await apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ answers: [{ questionId: foreignQId, selectedOptionIndex: 0 }] }),
    });
    const badQIdFmtRes = await apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ answers: [{ questionId: 'bad-id', selectedOptionIndex: 0 }] }),
    });
    record(
      testId++,
      'Unknown/Foreign and Malformed Question IDs Rejected With HTTP 400',
      foreignSubmitRes.status === 400 && badQIdFmtRes.status === 400
    );

    const badOptChecks = await Promise.all([
      apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ answers: [{ questionId: a2Q0, selectedOptionIndex: -1 }] }),
      }),
      apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ answers: [{ questionId: a2Q0, selectedOptionIndex: 4 }] }),
      }),
      apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ answers: [{ questionId: a2Q0, selectedOptionIndex: '0' }] }),
      }),
    ]);
    record(
      testId++,
      'Invalid selectedOptionIndex Values (-1, 4, "0") Rejected With HTTP 400',
      badOptChecks.every((r) => r.status === 400)
    );

    const dupSubmitRes = await apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        answers: [
          { questionId: a2Q0, selectedOptionIndex: 0 },
          { questionId: a2Q0, selectedOptionIndex: 1 },
        ],
      }),
    });
    record(
      testId++,
      'Duplicate questionId Entries in Answers Rejected With HTTP 400',
      dupSubmitRes.status === 400
    );

    // 23 & 24. Invalid attempt ID (400) and missing attempt ID (404)
    const malformedSubmitId = await apiRequest(`${baseUrl}/not-an-id/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ answers: [] }),
    });
    record(
      testId++,
      'Malformed Attempt ID on POST /:id/submit Returns HTTP 400',
      malformedSubmitId.status === 400
    );

    const missingSubmitId = await apiRequest(`${baseUrl}/${fakeObjId}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ answers: [] }),
    });
    record(
      testId++,
      'Non-Existent Valid Attempt ID on POST /:id/submit Returns HTTP 404',
      missingSubmitId.status === 404
    );

    // 25. Cross-user submit blocked with 404
    const crossSubmitRes = await apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenB),
      body: JSON.stringify({ answers: [{ questionId: a2Q0, selectedOptionIndex: 0 }] }),
    });
    const stillInProgressA2 = await AssessmentAttempt.findById(attemptIdA2).lean();
    record(
      testId++,
      'Cross-User Submission Returns HTTP 404 & Leaves Attempt In-Progress',
      crossSubmitRes.status === 404 && stillInProgressA2.status === 'in-progress'
    );

    // 26. Duplicate submit on already completed attempt returns 409
    const repeatSubmitRes = await apiRequest(`${baseUrl}/${attemptIdA1}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ answers: partialAnswersA1 }),
    });
    record(
      testId++,
      'Re-Submitting Already Completed Attempt Returns HTTP 409 Conflict',
      repeatSubmitRes.status === 409
    );

    // 27. Concurrent HTTP submissions allow strictly one completion
    const a2AllCorrect = dbAttemptA2.questions.map((q) => ({
      questionId: String(q.question),
      selectedOptionIndex: q.correctOptionIndex,
    }));
    const concurrentHttp = await Promise.all([
      apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ answers: a2AllCorrect, durationSeconds: 60 }),
      }),
      apiRequest(`${baseUrl}/${attemptIdA2}/submit`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: JSON.stringify({ answers: a2AllCorrect, durationSeconds: 60 }),
      }),
    ]);
    const ok200Count = concurrentHttp.filter((r) => r.status === 200).length;
    const conflict409Count = concurrentHttp.filter((r) => r.status === 409).length;
    record(
      testId++,
      'Concurrent Duplicate HTTP Submissions Allow Exactly One 200 & One 409',
      ok200Count === 1 && conflict409Count === 1,
      `200=${ok200Count}, 409=${conflict409Count}`
    );

    // =========================================================================
    // GROUP E: HISTORY AND RESULT APIS
    // =========================================================================
    console.log('\n--- GROUP E: HISTORY & RESULT APIS ---');

    // Create 1 active in-progress attempt for A and 1 completed attempt for B
    const startA3Active = await apiRequest(`${baseUrl}/start`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ category: 'react', difficulty: 'hard', questionCount: 3 }),
    });
    const attemptIdA3Active = startA3Active.body?.data?.attempt?.attemptId;
    if (attemptIdA3Active) createdAttemptIds.push(attemptIdA3Active);

    const startB1 = await apiRequest(`${baseUrl}/start`, {
      method: 'POST',
      headers: authHeaders(tokenB),
      body: JSON.stringify({ category: 'nodejs', difficulty: 'easy', questionCount: 2 }),
    });
    const attemptIdB1 = startB1.body?.data?.attempt?.attemptId;
    if (attemptIdB1) createdAttemptIds.push(attemptIdB1);
    const dbB1 = await AssessmentAttempt.findById(attemptIdB1)
      .select('+questions.correctOptionIndex')
      .lean();
    await apiRequest(`${baseUrl}/${attemptIdB1}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenB),
      body: JSON.stringify({
        answers: dbB1.questions.map((q) => ({
          questionId: String(q.question),
          selectedOptionIndex: q.correctOptionIndex,
        })),
      }),
    });

    // 28. History returns only authenticated user's completed attempts by default
    const historyARes = await apiRequest(`${baseUrl}/history`, {
      headers: authHeaders(tokenA),
    });
    const historyItems = historyARes.body?.data?.attempts || [];
    record(
      testId++,
      'GET /history Returns Only User A Completed Attempts (Excludes User B & Active)',
      historyARes.status === 200 &&
        historyItems.length === 3 &&
        historyItems.every((a) => a.status === 'completed') &&
        !historyItems.some((a) => a._id === attemptIdB1 || a._id === attemptIdA3Active),
      `count=${historyItems.length}`
    );

    // 29. Pagination works
    const page1Res = await apiRequest(`${baseUrl}/history?page=1&limit=2`, {
      headers: authHeaders(tokenA),
    });
    const page2Res = await apiRequest(`${baseUrl}/history?page=2&limit=2`, {
      headers: authHeaders(tokenA),
    });
    const badLimitRes = await apiRequest(`${baseUrl}/history?limit=100`, {
      headers: authHeaders(tokenA),
    });
    record(
      testId++,
      'GET /history Pagination & Limit Guards Work Accurately',
      page1Res.body?.data?.attempts?.length === 2 &&
        page2Res.body?.data?.attempts?.length === 1 &&
        page1Res.body?.data?.pagination?.total === 3 &&
        page1Res.body?.data?.pagination?.pages === 2 &&
        badLimitRes.status === 400
    );

    // 30. History summary excludes questions snapshots and answer keys
    const historyJson = JSON.stringify(historyItems);
    record(
      testId++,
      'GET /history Summary Items Omit Question Snapshots and Answer Keys',
      historyItems.length === 3 &&
        !historyJson.includes('promptSnapshot') &&
        !historyJson.includes('correctOptionIndex') &&
        !historyJson.includes('explanation') &&
        historyItems.every((a) => !Object.prototype.hasOwnProperty.call(a, 'questions'))
    );

    // 31. Single completed result includes full details, topicBreakdown & recommendations
    const singleCompletedRes = await apiRequest(`${baseUrl}/history/${attemptIdA1}`, {
      headers: authHeaders(tokenA),
    });
    const singleAttempt = singleCompletedRes.body?.data?.attempt;
    record(
      testId++,
      'GET /history/:id Completed Attempt Returns Answers, Explanations, Breakdown & Recommendations',
      singleCompletedRes.status === 200 &&
        singleAttempt?.questions?.length === 5 &&
        singleAttempt.questions.every(
          (q) =>
            typeof q.correctOptionIndex === 'number' &&
            typeof q.explanation === 'string' &&
            typeof q.isCorrect === 'boolean'
        ) &&
        Array.isArray(singleCompletedRes.body?.data?.topicBreakdown) &&
        Array.isArray(singleCompletedRes.body?.data?.recommendations)
    );

    // 32. Single in-progress result hides answer keys, explanations & correctness
    const singleActiveRes = await apiRequest(`${baseUrl}/history/${attemptIdA3Active}`, {
      headers: authHeaders(tokenA),
    });
    const activeJson = JSON.stringify(singleActiveRes.body?.data?.attempt);
    record(
      testId++,
      'GET /history/:id In-Progress Attempt Never Exposes Answer Keys or Explanations',
      singleActiveRes.status === 200 &&
        singleActiveRes.body?.data?.attempt?.status === 'in-progress' &&
        !activeJson.includes('correctOptionIndex') &&
        !activeJson.includes('explanation') &&
        !activeJson.includes('isCorrect')
    );

    // 33 & 34. Cross-user result (404) & malformed ID (400)
    const crossGetRes = await apiRequest(`${baseUrl}/history/${attemptIdA1}`, {
      headers: authHeaders(tokenB),
    });
    record(
      testId++,
      'Cross-User GET /history/:id Blocked With HTTP 404',
      crossGetRes.status === 404
    );

    const invalidGetIdRes = await apiRequest(`${baseUrl}/history/bad-object-id`, {
      headers: authHeaders(tokenA),
    });
    record(
      testId++,
      'Invalid ID on GET /history/:id Rejected With HTTP 400',
      invalidGetIdRes.status === 400
    );

    // =========================================================================
    // GROUP F: DELETE API
    // =========================================================================
    console.log('\n--- GROUP F: DELETE API ---');

    // 35. Owned attempt can be deleted
    const delOwnedRes = await apiRequest(`${baseUrl}/history/${attemptIdTamper}`, {
      method: 'DELETE',
      headers: authHeaders(tokenA),
    });
    const deletedDocCheck = await AssessmentAttempt.findById(attemptIdTamper).lean();
    record(
      testId++,
      'DELETE /history/:id Deletes Owned Attempt & Returns Standard Envelope',
      delOwnedRes.status === 200 &&
        delOwnedRes.body?.success === true &&
        deletedDocCheck === null
    );

    // 36. Cross-user deletion returns 404
    const crossDelRes = await apiRequest(`${baseUrl}/history/${attemptIdA1}`, {
      method: 'DELETE',
      headers: authHeaders(tokenB),
    });
    const intactA1AfterCrossDel = await AssessmentAttempt.findById(attemptIdA1).lean();
    record(
      testId++,
      'Cross-User DELETE /history/:id Blocked With HTTP 404 Without Deleting',
      crossDelRes.status === 404 && Boolean(intactA1AfterCrossDel)
    );

    // 37. Invalid delete ID returns 400
    const badDelIdRes = await apiRequest(`${baseUrl}/history/invalid-id`, {
      method: 'DELETE',
      headers: authHeaders(tokenA),
    });
    record(
      testId++,
      'Invalid ID on DELETE /history/:id Rejected With HTTP 400',
      badDelIdRes.status === 400
    );

    // =========================================================================
    // GROUP G: ANALYTICS & RECOMMENDATIONS
    // =========================================================================
    console.log('\n--- GROUP G: ANALYTICS & RECOMMENDATIONS ---');

    // Remaining User A completed attempts: A1 (python 60%) and A2 (javascript 100%) -> avg 80, highest 100, latest 100.
    // A3 is still in-progress and must be excluded!
    // 38. Analytics from completed attempts only
    const analyticsARes = await apiRequest(`${baseUrl}/analytics`, {
      headers: authHeaders(tokenA),
    });
    const analyticsA = analyticsARes.body?.data;
    record(
      testId++,
      'GET /analytics Computes Metrics Strictly From Completed Attempts (Ignores In-Progress)',
      analyticsARes.status === 200 &&
        analyticsA?.totalCompletedAttempts === 2 &&
        analyticsA?.averageScore === 80 &&
        analyticsA?.highestScore === 100 &&
        analyticsA?.latestScore === 100 &&
        analyticsA?.categoryPerformance?.length === 2 &&
        analyticsA?.recentTrend?.length === 2,
      `total=${analyticsA?.totalCompletedAttempts}, avg=${analyticsA?.averageScore}, high=${analyticsA?.highestScore}`
    );

    // 39. Analytics isolated by user (User B only has 1 nodejs 100%)
    const analyticsBRes = await apiRequest(`${baseUrl}/analytics`, {
      headers: authHeaders(tokenB),
    });
    const analyticsB = analyticsBRes.body?.data;
    record(
      testId++,
      'GET /analytics Strictly Isolated Per User',
      analyticsBRes.status === 200 &&
        analyticsB?.totalCompletedAttempts === 1 &&
        analyticsB?.categoryPerformance?.length === 1 &&
        analyticsB.categoryPerformance[0].category === 'nodejs'
    );

    // 40. Empty analytics state (User C)
    const analyticsCRes = await apiRequest(`${baseUrl}/analytics`, {
      headers: authHeaders(tokenC),
    });
    const analyticsC = analyticsCRes.body?.data;
    record(
      testId++,
      'GET /analytics Empty State Returns Zeroed Metrics Without Fabrication',
      analyticsCRes.status === 200 &&
        analyticsC?.totalCompletedAttempts === 0 &&
        analyticsC?.averageScore === 0 &&
        analyticsC?.highestScore === 0 &&
        analyticsC?.latestScore === null &&
        Array.isArray(analyticsC?.categoryPerformance) &&
        analyticsC.categoryPerformance.length === 0
    );

    // 41. Recommendations use actual historical weak topics (User A had wrong/unanswered in A1 python)
    const recARes = await apiRequest(`${baseUrl}/recommendations`, {
      headers: authHeaders(tokenA),
    });
    const recAData = recARes.body?.data;
    record(
      testId++,
      'GET /recommendations Uses Historical Weak Topics From Completed Attempts',
      recARes.status === 200 &&
        recAData?.status === 'weak-topics-found' &&
        recAData?.recommendations?.length >= 1 &&
        recAData.recommendations.every((r) => r.category === 'python' && r.percentage < 80),
      `recs=${recAData?.recommendations?.length}, top=${recAData?.recommendations?.[0]?.topic} (${recAData?.recommendations?.[0]?.percentage}%)`
    );

    // 42. Empty recommendations state (User C)
    const recCRes = await apiRequest(`${baseUrl}/recommendations`, {
      headers: authHeaders(tokenC),
    });
    record(
      testId++,
      'GET /recommendations Empty History Returns "insufficient-data"',
      recCRes.status === 200 &&
        recCRes.body?.data?.status === 'insufficient-data' &&
        Array.isArray(recCRes.body?.data?.recommendations) &&
        recCRes.body.data.recommendations.length === 0 &&
        recCRes.body?.data?.suggestedNextAssessment === null
    );

    // 43. No-weak-topics state (User D completes an easy quiz 100%)
    const startD1 = await apiRequest(`${baseUrl}/start`, {
      method: 'POST',
      headers: authHeaders(tokenD),
      body: JSON.stringify({ category: 'communication', difficulty: 'easy', questionCount: 3 }),
    });
    const attemptIdD1 = startD1.body?.data?.attempt?.attemptId;
    if (attemptIdD1) createdAttemptIds.push(attemptIdD1);
    const dbD1 = await AssessmentAttempt.findById(attemptIdD1)
      .select('+questions.correctOptionIndex')
      .lean();
    await apiRequest(`${baseUrl}/${attemptIdD1}/submit`, {
      method: 'POST',
      headers: authHeaders(tokenD),
      body: JSON.stringify({
        answers: dbD1.questions.map((q) => ({
          questionId: String(q.question),
          selectedOptionIndex: q.correctOptionIndex,
        })),
      }),
    });

    const recDRes = await apiRequest(`${baseUrl}/recommendations`, {
      headers: authHeaders(tokenD),
    });
    record(
      testId++,
      'GET /recommendations Strong History Returns "no-weak-topics" With Next Step',
      recDRes.status === 200 &&
        recDRes.body?.data?.status === 'no-weak-topics' &&
        recDRes.body.data.recommendations.length === 0 &&
        recDRes.body?.data?.suggestedNextAssessment?.category === 'communication' &&
        recDRes.body?.data?.suggestedNextAssessment?.difficulty === 'medium'
    );

    // 44. Recommendations metrics match exact attempt snapshot totals (no fabricated values)
    const pythonCorrectFromA1 = submitResA1.body.data.topicBreakdown.filter((t) =>
      recAData.recommendations.some((r) => r.topic === t.topic)
    );
    const metricsExactMatch =
      pythonCorrectFromA1.length === recAData.recommendations.length &&
      recAData.recommendations.every((r) => {
        const tb = pythonCorrectFromA1.find((t) => t.topic === r.topic);
        return (
          tb &&
          tb.percentage === r.percentage &&
          tb.totalQuestions === r.totalQuestions &&
          tb.correctCount === r.correctCount
        );
      });
    record(
      testId++,
      'Recommendations Metrics Match Actual Persisted Performance Without Fabrication',
      metricsExactMatch
    );
  } catch (err) {
    failed++;
    console.error('Unexpected fatal verification error:', err);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    const mongoose = require('mongoose');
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
