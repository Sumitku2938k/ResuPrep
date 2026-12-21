const path = require('path');
const fs = require('fs');
const vm = require('vm');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = require('../src/config/db');
const AssessmentQuestion = require('../src/models/AssessmentQuestion');
const Job = require('../src/models/Job');
const Template = require('../src/models/Template');
const FAQ = require('../src/models/FAQ');
const {
  seedAssessments,
  assessmentQuestions,
  ASSESSMENT_CATEGORIES,
} = require('./seed_assessments');

/**
 * Extracts the original 25 hardcoded `tracks` from frontend/src/pages/Assessment.jsx
 * so preservation is verified against the real file rather than a duplicated copy.
 */
function loadOriginalFrontendTracks() {
  const assessmentJsxPath = path.resolve(__dirname, '../../frontend/src/pages/Assessment.jsx');
  const source = fs.readFileSync(assessmentJsxPath, 'utf-8');
  const match = source.match(/const tracks = (\{[\s\S]*?\n\});/);
  if (!match) {
    throw new Error('Could not parse tracks from frontend/src/pages/Assessment.jsx');
  }
  const sandbox = {};
  vm.runInNewContext(`result = ${match[1]}`, sandbox);
  return sandbox.result;
}

async function runAssessmentBankVerification() {
  console.log('===================================================================');
  console.log('  RESUPREP - PHASE 6 CHECKPOINT 3: QUESTION BANK VERIFICATION      ');
  console.log('===================================================================\n');

  console.log('Connecting to MongoDB...');
  await connectDB();
  console.log(`Connected to MongoDB Host: ${mongoose.connection.host}\n`);

  await AssessmentQuestion.init();

  const testResults = [];
  function record(testNum, name, pass, details) {
    testResults.push({ testNum, name, pass, details });
    console.log(`[TEST ${String(testNum).padStart(2, '0')}] ${pass ? '✅ PASS' : '❌ FAIL'}: ${name}`);
    if (details) console.log(`   └─ ${details}`);
  }

  const createdTestSlugs = [];

  const validBaseQuestion = {
    slug: `test-valid-question-${Date.now()}`,
    category: 'python',
    difficulty: 'easy',
    questionType: 'mcq-single',
    prompt: 'Which Python statement removes a key and returns its value from a dictionary?',
    options: ['dict.pop(key)', 'dict.clear()', 'dict.keys()', 'dict.copy()'],
    correctOptionIndex: 0,
    explanation: '`dict.pop(key)` deletes the specified key and returns its mapped value.',
    topic: 'Dictionaries',
    tags: ['python', 'dict'],
    marks: 1,
    isActive: true,
  };

  async function failsValidation(docData) {
    try {
      const doc = new AssessmentQuestion(docData);
      await doc.validate();
      return false;
    } catch (err) {
      return err.name === 'ValidationError';
    }
  }

  try {
    // -------------------------------------------------------------------------
    // SECTION A: MODEL VALIDATION TESTS (1-16)
    // -------------------------------------------------------------------------
    console.log('\n--- SECTION A: MODEL VALIDATION ---');

    // TEST 01: Valid question saves successfully
    const validSlug = `test-save-valid-${Date.now()}`;
    createdTestSlugs.push(validSlug);
    const savedValid = await AssessmentQuestion.create({ ...validBaseQuestion, slug: validSlug });
    record(
      1,
      'Valid Question Saves Successfully',
      Boolean(savedValid && savedValid._id && savedValid.marks === 1),
      `Saved _id: ${savedValid?._id}, marks: ${savedValid?.marks}`
    );

    // TEST 02: Missing prompt rejected
    const { prompt: _p, ...noPrompt } = validBaseQuestion;
    record(2, 'Missing Prompt Rejected', await failsValidation(noPrompt));

    // TEST 03: Empty / whitespace-only prompt rejected
    record(
      3,
      'Empty Prompt Rejected',
      await failsValidation({ ...validBaseQuestion, prompt: '   ' })
    );

    // TEST 04: Missing options rejected
    const { options: _o, ...noOptions } = validBaseQuestion;
    record(4, 'Missing Options Rejected', await failsValidation(noOptions));

    // TEST 05: mcq-single with fewer than 4 options rejected
    record(
      5,
      'mcq-single With Fewer Than 4 Options Rejected',
      await failsValidation({
        ...validBaseQuestion,
        options: ['A', 'B', 'C'],
        correctOptionIndex: 0,
      })
    );

    // TEST 06: mcq-single with more than 4 options rejected
    record(
      6,
      'mcq-single With More Than 4 Options Rejected',
      await failsValidation({
        ...validBaseQuestion,
        options: ['A', 'B', 'C', 'D', 'E'],
        correctOptionIndex: 0,
      })
    );

    // TEST 07: Blank option string rejected
    record(
      7,
      'Blank Option String Rejected',
      await failsValidation({
        ...validBaseQuestion,
        options: ['Valid 1', '   ', 'Valid 3', 'Valid 4'],
      })
    );

    // TEST 08: Invalid correctOptionIndex (negative / non-integer / null) rejected
    const negIdxFail = await failsValidation({ ...validBaseQuestion, correctOptionIndex: -1 });
    const floatIdxFail = await failsValidation({ ...validBaseQuestion, correctOptionIndex: 1.5 });
    const nullIdxFail = await failsValidation({ ...validBaseQuestion, correctOptionIndex: null });
    record(
      8,
      'Invalid Correct Answer Index Rejected (-1, 1.5, null)',
      negIdxFail && floatIdxFail && nullIdxFail,
      `neg=${negIdxFail}, float=${floatIdxFail}, null=${nullIdxFail}`
    );

    // TEST 09: Correct answer index outside options array bounds rejected
    record(
      9,
      'Correct Answer Index Outside Options Array Rejected (index 4)',
      await failsValidation({ ...validBaseQuestion, correctOptionIndex: 4 })
    );

    // TEST 10: Missing explanation rejected
    const { explanation: _e, ...noExplanation } = validBaseQuestion;
    record(10, 'Missing Explanation Rejected', await failsValidation(noExplanation));

    // TEST 11: Invalid category rejected
    record(
      11,
      'Invalid Category Rejected ("cobol")',
      await failsValidation({ ...validBaseQuestion, category: 'cobol' })
    );

    // TEST 12: Invalid difficulty rejected ("mixed" or "expert")
    const mixedFail = await failsValidation({ ...validBaseQuestion, difficulty: 'mixed' });
    const expertFail = await failsValidation({ ...validBaseQuestion, difficulty: 'expert' });
    record(
      12,
      'Invalid Difficulty Rejected ("mixed", "expert")',
      mixedFail && expertFail,
      `mixed rejected=${mixedFail}, expert rejected=${expertFail}`
    );

    // TEST 13: Invalid questionType rejected
    record(
      13,
      'Invalid Question Type Rejected ("essay")',
      await failsValidation({ ...validBaseQuestion, questionType: 'essay' })
    );

    // TEST 14: Missing topic rejected
    const { topic: _t, ...noTopic } = validBaseQuestion;
    record(14, 'Missing Topic Rejected', await failsValidation(noTopic));

    // TEST 15: Invalid marks rejected (0, -2, NaN)
    const zeroMarksFail = await failsValidation({ ...validBaseQuestion, marks: 0 });
    const negMarksFail = await failsValidation({ ...validBaseQuestion, marks: -2 });
    const nanMarksFail = await failsValidation({ ...validBaseQuestion, marks: NaN });
    record(
      15,
      'Invalid Marks Rejected (0, -2, NaN)',
      zeroMarksFail && negMarksFail && nanMarksFail,
      `zero=${zeroMarksFail}, neg=${negMarksFail}, NaN=${nanMarksFail}`
    );

    // TEST 16: Duplicate slug rejected
    let dupRejected = false;
    try {
      await AssessmentQuestion.create({ ...validBaseQuestion, slug: validSlug });
    } catch (err) {
      dupRejected = err.code === 11000;
    }
    record(16, 'Duplicate Slug Rejected With E11000', dupRejected);

    // -------------------------------------------------------------------------
    // SECTION B: SEED & DISTRIBUTION TESTS (17-28)
    // -------------------------------------------------------------------------
    console.log('\n--- SECTION B: SEED & DISTRIBUTION ---');

    // Snapshot unrelated collection counts before seeding
    const preJobCount = await Job.countDocuments();
    const preTplCount = await Template.countDocuments();
    const preFaqCount = await FAQ.countDocuments();

    // Also insert an outside non-seed question to prove deleteMany is never run
    const outsideSlug = `outside-non-seed-${Date.now()}`;
    createdTestSlugs.push(outsideSlug);
    await AssessmentQuestion.create({ ...validBaseQuestion, slug: outsideSlug });

    // TEST 17: Seed command completes successfully
    const seedRes1 = await seedAssessments();
    const seededSlugs = assessmentQuestions.map((q) => q.slug);
    const seededDbCount = await AssessmentQuestion.countDocuments({ slug: { $in: seededSlugs } });
    record(
      17,
      'Seed Command Completes Successfully',
      seedRes1.total >= 120 && seededDbCount === seedRes1.total,
      `Seeded count: ${seededDbCount} / expected ${seedRes1.total}`
    );

    // TEST 18: All 8 approved categories have active questions
    const approvedSlugs = ASSESSMENT_CATEGORIES.map((c) => c.slug);
    const catAgg = await AssessmentQuestion.aggregate([
      { $match: { isActive: true, slug: { $in: seededSlugs } } },
      { $group: { _id: '$category', total: { $sum: 1 } } },
    ]);
    const catMap = Object.fromEntries(catAgg.map((r) => [r._id, r.total]));
    const all8HaveQuestions = approvedSlugs.every((slug) => (catMap[slug] || 0) > 0);
    record(
      18,
      'All 8 Approved Categories Have Active Questions',
      all8HaveQuestions && catAgg.length === 8,
      JSON.stringify(catMap)
    );

    // TEST 19 & 20: Every category has Easy/Medium/Hard with >= 5 per combination
    const matrixAgg = await AssessmentQuestion.aggregate([
      { $match: { isActive: true, slug: { $in: seededSlugs } } },
      { $group: { _id: { category: '$category', difficulty: '$difficulty' }, count: { $sum: 1 } } },
    ]);
    const matrixMap = {};
    for (const row of matrixAgg) {
      matrixMap[`${row._id.category}:${row._id.difficulty}`] = row.count;
    }

    const difficulties = ['easy', 'medium', 'hard'];
    const allCellsPresent = approvedSlugs.every((cat) =>
      difficulties.every((diff) => (matrixMap[`${cat}:${diff}`] || 0) > 0)
    );
    const allCellsMin5 = approvedSlugs.every((cat) =>
      difficulties.every((diff) => (matrixMap[`${cat}:${diff}`] || 0) >= 5)
    );

    record(
      19,
      'Every Category Has Easy, Medium, and Hard Questions',
      allCellsPresent,
      `Populated cells: ${matrixAgg.length}/24`
    );
    record(
      20,
      'Every Category/Difficulty Combination Has At Least 5 Questions',
      allCellsMin5,
      `Minimum cell count observed: ${Math.min(...approvedSlugs.flatMap((c) => difficulties.map((d) => matrixMap[`${c}:${d}`] || 0)))}`
    );

    // TEST 21: All 25 original Assessment.jsx questions preserved verbatim
    const originalTracks = loadOriginalFrontendTracks();
    const originalFlat = Object.entries(originalTracks).flatMap(([track, qs]) =>
      qs.map((q) => ({ track, ...q }))
    );
    const dbSeededFull = await AssessmentQuestion.find({ slug: { $in: seededSlugs } })
      .select('+correctOptionIndex +explanation +correctOptionIndexes')
      .lean();

    const missingOriginals = [];
    for (const orig of originalFlat) {
      const found = dbSeededFull.find(
        (dbQ) =>
          dbQ.prompt === orig.q &&
          JSON.stringify(dbQ.options) === JSON.stringify(orig.options) &&
          dbQ.correctOptionIndex === orig.correct
      );
      if (!found) {
        missingOriginals.push(`${orig.track}: ${orig.q}`);
      }
    }
    record(
      21,
      'All 25 Original Questions From Assessment.jsx Preserved Accurately',
      originalFlat.length === 25 && missingOriginals.length === 0,
      `Verified ${originalFlat.length - missingOriginals.length}/${originalFlat.length} original questions matched verbatim`
    );

    // TEST 22-25: Structural integrity across all seeded records
    const allHave4ValidOpts = dbSeededFull.every(
      (q) =>
        q.questionType === 'mcq-single' &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        q.options.every((opt) => typeof opt === 'string' && opt.trim().length > 0)
    );
    record(22, 'Every Seeded Question Has 4 Valid Non-Empty Options', allHave4ValidOpts);

    const allHaveValidIdx = dbSeededFull.every(
      (q) => Number.isInteger(q.correctOptionIndex) && q.correctOptionIndex >= 0 && q.correctOptionIndex < 4
    );
    record(23, 'Every Seeded Question Has Valid Answer Index (0..3)', allHaveValidIdx);

    const allHaveMeta = dbSeededFull.every(
      (q) =>
        typeof q.explanation === 'string' &&
        q.explanation.trim().length > 0 &&
        typeof q.topic === 'string' &&
        q.topic.trim().length > 0 &&
        typeof q.slug === 'string' &&
        q.slug.trim().length > 0
    );
    record(24, 'Every Seeded Question Has Non-Empty Explanation, Topic, and Slug', allHaveMeta);

    const allHaveMarks1 = dbSeededFull.every((q) => q.marks === 1);
    record(25, 'All Seeded Questions Have marks: 1', allHaveMarks1);

    // TEST 26: Idempotency check on second seed run
    const countBeforeRun2 = await AssessmentQuestion.countDocuments({ slug: { $in: seededSlugs } });
    const seedRes2 = await seedAssessments();
    const countAfterRun2 = await AssessmentQuestion.countDocuments({ slug: { $in: seededSlugs } });
    record(
      26,
      'Re-Running Seed Script Is 100% Idempotent (0 New Insertions)',
      countBeforeRun2 === countAfterRun2 && seedRes2.inserted === 0 && seedRes2.updated === seedRes1.total,
      `Before=${countBeforeRun2}, After=${countAfterRun2}, Inserted=${seedRes2.inserted}, Updated=${seedRes2.updated}`
    );

    // TEST 27: Re-running seed script updates an existing question by slug
    const targetQ = assessmentQuestions[0];
    const origExplanation = targetQ.explanation;
    const tempExplanation = `${origExplanation} [CHK3-UPDATE-VERIFIED]`;
    targetQ.explanation = tempExplanation;
    await seedAssessments();
    const updatedDoc = await AssessmentQuestion.findOne({ slug: targetQ.slug })
      .select('+explanation')
      .lean();
    const updateWorked = updatedDoc?.explanation === tempExplanation;
    targetQ.explanation = origExplanation;
    await seedAssessments();
    record(
      27,
      'Re-Running Seed Script Updates Existing Question By Slug',
      Boolean(updateWorked),
      `Updated explanation persisted & restored cleanly: ${Boolean(updateWorked)}`
    );

    // TEST 28: No unrelated collection or outside question deleted/modified
    const postJobCount = await Job.countDocuments();
    const postTplCount = await Template.countDocuments();
    const postFaqCount = await FAQ.countDocuments();
    const outsideStillIntact = await AssessmentQuestion.findOne({ slug: outsideSlug }).lean();
    const unrelatedIntact =
      preJobCount === postJobCount &&
      preTplCount === postTplCount &&
      preFaqCount === postFaqCount &&
      Boolean(outsideStillIntact);
    record(
      28,
      'Unrelated Collections and Non-Seed Records Untouched',
      unrelatedIntact,
      `Jobs(${postJobCount}), Templates(${postTplCount}), FAQs(${postFaqCount}), Outside question intact=${Boolean(outsideStillIntact)}`
    );

    // -------------------------------------------------------------------------
    // SECTION C: ANSWER SECURITY TESTS (29-32)
    // -------------------------------------------------------------------------
    console.log('\n--- SECTION C: ANSWER SECURITY ---');

    const defaultQueriedDocs = await AssessmentQuestion.find({ slug: { $in: seededSlugs } }).limit(5).lean();
    const sampleDoc = defaultQueriedDocs[0] || {};

    record(
      29,
      'Normal Query Does NOT Return correctOptionIndex',
      !Object.prototype.hasOwnProperty.call(sampleDoc, 'correctOptionIndex'),
      `Has correctOptionIndex: ${Object.prototype.hasOwnProperty.call(sampleDoc, 'correctOptionIndex')}`
    );

    record(
      30,
      'Normal Query Does NOT Return explanation',
      !Object.prototype.hasOwnProperty.call(sampleDoc, 'explanation'),
      `Has explanation: ${Object.prototype.hasOwnProperty.call(sampleDoc, 'explanation')}`
    );

    record(
      31,
      'Normal Query Does NOT Return correctOptionIndexes',
      !Object.prototype.hasOwnProperty.call(sampleDoc, 'correctOptionIndexes'),
      `Has correctOptionIndexes: ${Object.prototype.hasOwnProperty.call(sampleDoc, 'correctOptionIndexes')}`
    );

    const trustedDoc = await AssessmentQuestion.findOne({ slug: seededSlugs[0] })
      .select('+correctOptionIndex +explanation')
      .lean();
    record(
      32,
      'Explicit Trusted Query Retrieves Answer Key & Explanation for Scoring',
      Number.isInteger(trustedDoc?.correctOptionIndex) && typeof trustedDoc?.explanation === 'string',
      `Retrieved index: ${trustedDoc?.correctOptionIndex}, explanation length: ${trustedDoc?.explanation?.length}`
    );

    // -------------------------------------------------------------------------
    // SECTION D: INDEX VERIFICATION TESTS (33-35)
    // -------------------------------------------------------------------------
    console.log('\n--- SECTION D: INDEX VERIFICATION ---');

    const indexes = await AssessmentQuestion.collection.indexes();
    const slugIndex = indexes.find((idx) => idx.key?.slug === 1);
    const compoundIndex = indexes.find(
      (idx) =>
        idx.key?.category === 1 &&
        idx.key?.difficulty === 1 &&
        idx.key?.questionType === 1 &&
        idx.key?.isActive === 1
    );

    record(
      33,
      'Unique Slug Index Exists',
      Boolean(slugIndex && slugIndex.unique === true),
      `slug index: ${JSON.stringify(slugIndex?.key)}, unique: ${slugIndex?.unique}`
    );

    record(
      34,
      'Required Compound Index Exists (category, difficulty, questionType, isActive)',
      Boolean(compoundIndex),
      `compound index: ${JSON.stringify(compoundIndex?.key)}`
    );

    // Expected exact indexes: _id_, slug_1, category_1_difficulty_1_questionType_1_isActive_1, isActive_1
    const noRedundantIndexes = indexes.length === 4;
    record(
      35,
      'No Unnecessary Duplicate Indexes Introduced',
      noRedundantIndexes,
      `Exact index count: ${indexes.length} (${indexes.map((i) => i.name).join(', ')})`
    );
  } catch (error) {
    console.error('Fatal harness error:', error);
    record(99, 'Harness Execution Exception', false, error.message);
  } finally {
    if (createdTestSlugs.length > 0) {
      await AssessmentQuestion.deleteMany({ slug: { $in: createdTestSlugs } });
      console.log(`\nCleaned up ${createdTestSlugs.length} temporary verification record(s).`);
    }

    const totalSeededInDb = await AssessmentQuestion.countDocuments({
      slug: { $in: assessmentQuestions.map((q) => q.slug) },
    });
    console.log(`Active seeded AssessmentQuestion records in MongoDB: ${totalSeededInDb}`);

    await mongoose.disconnect();
    console.log('MongoDB connection disconnected.');

    const passedCount = testResults.filter((t) => t.pass).length;
    const failedCount = testResults.length - passedCount;
    console.log('\n===================================================================');
    console.log(
      `VERIFICATION SUMMARY: ${failedCount === 0 ? 'ALL TESTS PASSED ✅' : 'FAILURES DETECTED ❌'}`
    );
    console.log(`Total Tests: ${testResults.length} | Passed: ${passedCount} | Failed: ${failedCount}`);
    console.log('===================================================================\n');

    process.exit(failedCount === 0 ? 0 : 1);
  }
}

runAssessmentBankVerification().catch((err) => {
  console.error('Fatal uncaught exception:', err);
  process.exit(1);
});
