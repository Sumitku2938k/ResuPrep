const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/models/User');
const ResumeBuilder = require('../src/models/ResumeBuilder');
const Job = require('../src/models/Job');

function httpRequest(urlStr, options = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const reqOptions = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: options.method || 'GET',
      headers: options.headers || {},
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        let parsed;
        try {
          parsed = JSON.parse(data);
        } catch {
          parsed = data;
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: parsed,
        });
      });
    });

    req.on('error', (err) => reject(err));

    if (options.body) {
      const postData =
        typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      req.write(postData);
    }
    req.end();
  });
}

async function runCheckpoint9Verification() {
  console.log('===================================================================');
  console.log(' RESUPREP - PHASE 5 CHECKPOINT 9: MATCH RESULTS UI VERIFICATION    ');
  console.log('===================================================================\n');

  const helpersPath = path.resolve(__dirname, '../../frontend/src/utils/matchResultHelpers.js');
  const helpers = await import(pathToFileURL(helpersPath).href);

  console.log('Connecting to MongoDB...');
  await connectDB();

  const server = app.listen(0, async () => {
    const port = server.address().port;
    const baseUrl = `http://localhost:${port}/api/v1`;
    console.log(`Live Express test server active at: ${baseUrl}\n`);

    const testResults = [];
    function record(testNum, name, pass, details) {
      testResults.push({ testNum, name, pass, details });
      console.log(`[TEST ${String(testNum).padStart(2, '0')}] ${pass ? '✅ PASS' : '❌ FAIL'}: ${name}`);
      if (details) console.log(`   └─ ${details}`);
    }

    const cleanupUserIds = [];
    const cleanupResumeIds = [];
    const cleanupJobIds = [];

    try {
      const jobsJsxPath = path.resolve(__dirname, '../../frontend/src/pages/Jobs.jsx');
      const cardJsxPath = path.resolve(__dirname, '../../frontend/src/components/JobCard.jsx');
      const modalJsxPath = path.resolve(__dirname, '../../frontend/src/components/MatchResultModal.jsx');

      const jobsContent = fs.readFileSync(jobsJsxPath, 'utf-8');
      const cardContent = fs.readFileSync(cardJsxPath, 'utf-8');
      const modalContent = fs.readFileSync(modalJsxPath, 'utf-8');
      const helpersContent = fs.readFileSync(helpersPath, 'utf-8');

      // Setup test user, two resumes (A and B), and two jobs (normal + zero-skill edge job)
      const testEmail = `chk9_user_${Date.now()}@test.resuprep.internal`;
      const testUser = await User.create({
        name: 'Checkpoint 9 Tester',
        email: testEmail,
        password: 'Password123!',
      });
      cleanupUserIds.push(testUser._id);

      const testToken = jwt.sign({ id: testUser._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
      const authHeader = {
        Authorization: `Bearer ${testToken}`,
        'Content-Type': 'application/json',
      };

      const resumeA = await ResumeBuilder.create({
        user: testUser._id,
        title: 'Resume Alpha (React + Node)',
        personalInfo: {
          fullName: 'Confidential Alpha',
          email: 'alpha.secret@example.com',
          phone: '555-0101',
        },
        skills: ['JavaScript', 'React', 'Node.js', 'Docker'],
        experience: [
          {
            company: 'Alpha Corp',
            position: 'Senior Developer',
            startDate: '2019-01',
            endDate: '2024-06',
            current: false,
          },
        ],
      });
      cleanupResumeIds.push(resumeA._id);

      const resumeB = await ResumeBuilder.create({
        user: testUser._id,
        title: 'Resume Beta (Python Only)',
        skills: ['Python'],
        experience: [],
      });
      cleanupResumeIds.push(resumeB._id);

      const normalJob = await Job.create({
        title: 'Staff Full Stack Engineer (Chk9)',
        slug: `staff-full-stack-chk9-${Date.now()}`,
        company: 'Horizon Systems',
        location: 'Remote',
        description: 'Build reliable distributed web applications.',
        requiredSkills: ['JavaScript', 'React', 'TypeScript', 'Node.js'],
        preferredSkills: ['Docker', 'Kubernetes'],
        experience: { level: 'senior', min: 4, max: 8 },
        isActive: true,
      });
      cleanupJobIds.push(normalJob._id);

      const zeroSkillJob = await Job.create({
        title: 'General Coordinator (Chk9 Edge)',
        slug: `general-coord-chk9-${Date.now()}`,
        company: 'Vertex Labs',
        location: 'Remote',
        description: 'Coordinate cross-functional team schedules.',
        requiredSkills: [],
        preferredSkills: [],
        experience: { level: 'entry', min: 0 },
        isActive: true,
      });
      cleanupJobIds.push(zeroSkillJob._id);

      // Call Live Endpoints
      const resCatalogueMatchA = await httpRequest(`${baseUrl}/jobs/match`, {
        method: 'POST',
        headers: authHeader,
        body: { resumeId: resumeA._id.toString(), jobId: normalJob._id.toString() },
      });
      const matchDataA = resCatalogueMatchA.data?.data;

      const resCatalogueMatchB = await httpRequest(`${baseUrl}/jobs/match`, {
        method: 'POST',
        headers: authHeader,
        body: { resumeId: resumeB._id.toString(), jobId: normalJob._id.toString() },
      });
      const matchDataB = resCatalogueMatchB.data?.data;

      const resZeroSkillJob = await httpRequest(`${baseUrl}/jobs/match`, {
        method: 'POST',
        headers: authHeader,
        body: { resumeId: resumeA._id.toString(), jobId: zeroSkillJob._id.toString() },
      });
      const zeroSkillData = resZeroSkillJob.data?.data;

      // ─── DATA ACCURACY ───────────────────────────────────────────────────────

      // TEST 01: Actual backend match percentage normalization & bounds
      const pctValid = helpers.normalizeOverallMatchPercentage(matchDataA?.matchPercentage);
      const pctClampedHigh = helpers.normalizeOverallMatchPercentage(142);
      const pctClampedLow = helpers.normalizeOverallMatchPercentage(-15);
      const pctInvalid = helpers.normalizeOverallMatchPercentage('invalid');
      const pctNull = helpers.normalizeOverallMatchPercentage(null);
      record(
        1,
        'Actual backend matchPercentage preserved and non-numeric/out-of-range handled safely',
        pctValid === matchDataA?.matchPercentage &&
          pctClampedHigh === 100 &&
          pctClampedLow === 0 &&
          pctInvalid === null &&
          pctNull === null,
        `Live score=${pctValid}%, clamped(142)=${pctClampedHigh}, clamped(-15)=${pctClampedLow}, invalid=${pctInvalid}`
      );

      // TEST 02: Zero competing hardcoded 75/25 formula or random scores in frontend
      const allFrontendSrc = `${jobsContent}\n${cardContent}\n${modalContent}\n${helpersContent}`;
      const noHardcoded75_25 =
        !allFrontendSrc.includes('75% weight') &&
        !allFrontendSrc.includes('25% weight');
      const noMathRandom = !allFrontendSrc.includes('Math.random()');
      record(
        2,
        'No competing hardcoded 75%/25% formula or Math.random() in frontend matching UI',
        noHardcoded75_25 && noMathRandom,
        `No 75%/25% hardcode: ${noHardcoded75_25}, No Math.random: ${noMathRandom}`
      );

      // TEST 03: Required matched & missing skills accuracy + non-color accessibility
      const reqMatchedMatch =
        JSON.stringify(matchDataA?.matchedRequiredSkills) ===
        JSON.stringify(['JavaScript', 'React', 'Node.js']);
      const reqMissingMatch =
        JSON.stringify(matchDataA?.missingRequiredSkills) === JSON.stringify(['TypeScript']);
      const hasAccessibleSkillTextAndIcons =
        modalContent.includes('Matched Required') &&
        modalContent.includes('Missing Required') &&
        modalContent.includes('HiCheckCircle') &&
        modalContent.includes('HiExclamationCircle');
      record(
        3,
        'Required matched & missing skills match backend values and render with text + icons',
        reqMatchedMatch && reqMissingMatch && hasAccessibleSkillTextAndIcons,
        `Matched Req: ${matchDataA?.matchedRequiredSkills?.join(', ')}, Missing Req: ${matchDataA?.missingRequiredSkills?.join(', ')}`
      );

      // TEST 04: Preferred matched & missing skills accuracy + non-color accessibility
      const prefMatchedMatch =
        JSON.stringify(matchDataA?.matchedPreferredSkills) === JSON.stringify(['Docker']);
      const prefMissingMatch =
        JSON.stringify(matchDataA?.missingPreferredSkills) === JSON.stringify(['Kubernetes']);
      const hasPrefLabels =
        modalContent.includes('Matched Preferred') &&
        modalContent.includes('Absent Preferred') &&
        modalContent.includes('HiMinusCircle');
      record(
        4,
        'Preferred matched & missing skills match backend values with distinct accessible styling',
        prefMatchedMatch && prefMissingMatch && hasPrefLabels,
        `Matched Pref: ${matchDataA?.matchedPreferredSkills?.join(', ')}, Missing Pref: ${matchDataA?.missingPreferredSkills?.join(', ')}`
      );

      // TEST 05: Skill counts & scores match backend 85/15 breakdown without double-multiplying
      const normA = helpers.normalizeBreakdown(matchDataA?.breakdown);
      // 3/4 req = 75%, 1/2 pref = 50% => 0.85*75 + 0.15*50 = 63.75 + 7.5 = 71.25 -> 71%
      const test05Pass =
        normA &&
        normA.requiredWeightPct === 85 &&
        normA.preferredWeightPct === 15 &&
        normA.requiredScorePct === 75 &&
        normA.preferredScorePct === 50 &&
        normA.matchedRequiredCount === 3 &&
        normA.totalRequiredCount === 4 &&
        normA.matchedPreferredCount === 1 &&
        normA.totalPreferredCount === 2 &&
        Math.round(normA.requiredContribution + normA.preferredContribution) ===
          matchDataA?.matchPercentage;
      record(
        5,
        'Breakdown weights (85/15), scores (not double-multiplied), and counts match backend',
        Boolean(test05Pass),
        `Weights=${normA?.requiredWeightPct}/${normA?.preferredWeightPct}, Scores=${normA?.requiredScorePct}%/${normA?.preferredScorePct}%, Contrib=${normA?.requiredContribution}+${normA?.preferredContribution}`
      );

      // TEST 06: Decimal vs Percentage weight normalization & edge cases (100/0 and 0/100)
      const decWeights = helpers.normalizeBreakdown({
        requiredWeight: 0.85,
        preferredWeight: 0.15,
        requiredScore: 80,
        preferredScore: 50,
      });
      const reqOnlyWeights = helpers.normalizeBreakdown({
        requiredWeight: 100,
        preferredWeight: 0,
        requiredScore: 66.7,
        preferredScore: 0,
        matchedRequiredCount: 2,
        totalRequiredCount: 3,
        matchedPreferredCount: 0,
        totalPreferredCount: 0,
      });
      const decSingleWeight = helpers.normalizeWeights(1, 0);
      const test06Pass =
        decWeights.requiredWeightPct === 85 &&
        decWeights.preferredWeightPct === 15 &&
        decWeights.requiredScorePct === 80 &&
        reqOnlyWeights.requiredWeightPct === 100 &&
        reqOnlyWeights.preferredWeightPct === 0 &&
        decSingleWeight.requiredWeightPct === 100 &&
        decSingleWeight.preferredWeightPct === 0;
      record(
        6,
        'Decimal (0.85/0.15, 1/0) and percentage (100/0) weight formats normalize accurately',
        test06Pass,
        `Decimal(0.85,0.15)->${decWeights.requiredWeightPct}/${decWeights.preferredWeightPct}, Decimal(1,0)->${decSingleWeight.requiredWeightPct}/${decSingleWeight.preferredWeightPct}`
      );

      // TEST 07: Missing breakdown does not fabricate weights or crash
      const missingBd = helpers.normalizeBreakdown(null);
      const partialBd = helpers.normalizeBreakdown({});
      record(
        7,
        'Missing or empty breakdown fields handled safely without fabricating scores',
        missingBd === null &&
          partialBd.requiredWeightPct === null &&
          partialBd.requiredScorePct === null,
        `normalizeBreakdown(null)=${missingBd}, partial requiredWeightPct=${partialBd?.requiredWeightPct}`
      );

      // TEST 08: Empty required/preferred skill arrays handled gracefully in modal
      const handlesEmptyArrays =
        modalContent.includes('No required skills were explicitly listed') &&
        modalContent.includes('No preferred or bonus skills were specified');
      record(
        8,
        'Empty required and preferred skill arrays display clear explanatory messages',
        handlesEmptyArrays,
        `Empty skill array guards verified: ${handlesEmptyArrays}`
      );

      // ─── EXPERIENCE & SUGGESTIONS ────────────────────────────────────────────

      // TEST 09: Experience compatibility uses real backend fields (estimatedYears, note, below/partial/match/unknown)
      const normExpA = helpers.normalizeExperienceCompatibility(matchDataA?.experienceCompatibility);
      const normExpB = helpers.normalizeExperienceCompatibility(matchDataB?.experienceCompatibility);
      const normExpPartial = helpers.normalizeExperienceCompatibility({
        status: 'partial',
        requiredLevel: 'senior',
        requiredMinYears: 5,
        estimatedYears: 4,
        note: 'Estimated experience (4 yrs) is close to required 5 yrs.',
      });
      const normExpBelow = helpers.normalizeExperienceCompatibility({
        status: 'below',
        requiredLevel: 'senior',
        requiredMinYears: 5,
        estimatedYears: 1,
        note: 'Estimated experience (1 yrs) is below required 5 yrs.',
      });
      const normExpMissing = helpers.normalizeExperienceCompatibility(null);

      const expUsesActualFields =
        normExpA?.status === 'match' &&
        typeof normExpA?.estimatedYears === 'number' &&
        normExpA.estimatedYears >= 4 &&
        Boolean(normExpA.note) &&
        normExpB?.status === 'unknown' &&
        normExpPartial?.tone === 'warning' &&
        normExpBelow?.tone === 'danger' &&
        normExpMissing === null &&
        modalContent.includes('not independently verified employment history');
      record(
        9,
        'Experience compatibility maps status/requiredLevel/requiredMinYears/estimatedYears/note honestly',
        expUsesActualFields,
        `Alpha=${normExpA?.status}(${normExpA?.estimatedYears}y), Beta=${normExpB?.status}, Disclaimer present=true`
      );

      // TEST 10: Grounded improvement suggestions ONLY when backend returns them
      const realRespSuggestions = helpers.getGroundedSuggestions(matchDataA);
      const explicitRespSuggestions = helpers.getGroundedSuggestions({
        improvementSuggestions: ['Add TypeScript project examples.'],
      });
      record(
        10,
        'Improvement suggestions render only when explicitly returned by backend (no fake AI advice)',
        realRespSuggestions.length === 0 &&
          explicitRespSuggestions.length === 1 &&
          !modalContent.includes('AI Recommendation'),
        `Real backend suggestions count=${realRespSuggestions.length}, Explicit array count=${explicitRespSuggestions.length}`
      );

      // ─── ASSOCIATION & STALE STATE HANDLING ──────────────────────────────────

      // TEST 11: Catalogue association preserves exact jobId, jobTitle, company, resumeId, resumeTitle & hides PII
      const isCatalogueSource = helpers.getResultSourceType(matchDataA) === 'catalogue';
      const correctCatalogueIds =
        matchDataA?.jobId === normalJob._id.toString() &&
        matchDataA?.jobTitle === normalJob.title &&
        matchDataA?.company === normalJob.company &&
        matchDataA?.resumeId === resumeA._id.toString() &&
        matchDataA?.resumeTitle === resumeA.title;
      const noResumePiiInModal =
        !modalContent.includes('personalInfo') &&
        !modalContent.includes('.email') &&
        !modalContent.includes('.phone');
      record(
        11,
        'Catalogue match strictly associates jobId/jobTitle/company/resumeId/resumeTitle with zero PII',
        isCatalogueSource && correctCatalogueIds && noResumePiiInModal,
        `Source=${helpers.getResultSourceType(matchDataA)}, Job=${matchDataA?.jobTitle}, Resume=${matchDataA?.resumeTitle}`
      );

      // TEST 12: Switching selected resumes isolates & prevents stale match leakage across resumes
      const cacheMap = {};
      const keyA = helpers.getMatchCacheKey(resumeA._id.toString(), normalJob._id.toString());
      cacheMap[keyA] = matchDataA;

      const lookupForA = helpers.getAssociatedJobMatch(
        cacheMap,
        resumeA._id.toString(),
        normalJob._id.toString()
      );
      const lookupForB = helpers.getAssociatedJobMatch(
        cacheMap,
        resumeB._id.toString(),
        normalJob._id.toString()
      );
      const modalValidForA = helpers.isResultForCurrentResume(matchDataA, resumeA._id.toString());
      const modalRejectedForB = !helpers.isResultForCurrentResume(matchDataA, resumeB._id.toString());
      const resetsModalOnSwitch =
        jobsContent.includes('handleSelectResume') &&
        jobsContent.includes('setActiveMatchModal(null)') &&
        jobsContent.includes('handleSwitchTab');

      record(
        12,
        'Switching selected resume or tab prevents stale match result reuse across resumes/jobs',
        Boolean(
          lookupForA === matchDataA &&
            lookupForB === null &&
            modalValidForA &&
            modalRejectedForB &&
            resetsModalOnSwitch &&
            matchDataA.matchPercentage !== matchDataB.matchPercentage
        ),
        `Resume A score=${matchDataA?.matchPercentage}%, Resume B lookup=${lookupForB}, Resume B score=${matchDataB?.matchPercentage}%`
      );

      // TEST 13: Pasted JD identification & extractedSkills handling without invented company name
      const pastedJdRes = await httpRequest(`${baseUrl}/jobs/match-pasted`, {
        method: 'POST',
        headers: authHeader,
        body: {
          resumeId: resumeA._id.toString(),
          jobTitle: 'Backend Architect Role',
          jobDescription: 'Requirements:\nReact, Node.js, PostgreSQL.\nNice to have:\nDocker, AWS.',
        },
      });
      const pastedData = pastedJdRes.data?.data;
      const pastedSourceCheck =
        helpers.getResultSourceType(pastedData) === 'pasted' &&
        pastedData?.company === undefined &&
        pastedData?.jobTitle === 'Backend Architect Role' &&
        Array.isArray(pastedData?.extractedSkills?.requiredSkills) &&
        pastedData.extractedSkills.requiredSkills.includes('PostgreSQL') &&
        Array.isArray(pastedData?.extractedSkills?.preferredSkills) &&
        pastedData.extractedSkills.preferredSkills.includes('Docker') &&
        modalContent.includes('Custom Pasted Job Description') &&
        modalContent.includes('Extracted Skills From Pasted Text');

      record(
        13,
        'Pasted JD labeled as Custom Pasted Job Description with extractedSkills & no invented company',
        pastedSourceCheck,
        `Source=${helpers.getResultSourceType(pastedData)}, Extracted Req=${pastedData?.extractedSkills?.requiredSkills?.join(', ')}, Pref=${pastedData?.extractedSkills?.preferredSkills?.join(', ')}`
      );

      // ─── STATUS & ERROR STATES ───────────────────────────────────────────────

      // TEST 14: Backend statuses ('no-skills-found', 'insufficient-job-skills', 'success')
      const resNoSkills = await httpRequest(`${baseUrl}/jobs/match-pasted`, {
        method: 'POST',
        headers: authHeader,
        body: {
          resumeId: resumeA._id.toString(),
          jobDescription: 'Seeking a friendly team coordinator to help schedule weekly meetings and travel.',
        },
      });
      const noSkillsPayload = resNoSkills.data?.data;

      const statusNormal = helpers.resolveMatchStatus(matchDataA);
      const statusZeroJob = helpers.resolveMatchStatus(zeroSkillData);
      const statusNoSkillsJd = helpers.resolveMatchStatus(noSkillsPayload);

      record(
        14,
        'Status resolution differentiates success, insufficient-job-skills, and no-skills-found',
        statusNormal === 'success' &&
          statusZeroJob === 'insufficient-job-skills' &&
          statusNoSkillsJd === 'no-skills-found',
        `Normal="${statusNormal}", ZeroSkillCatalogue="${statusZeroJob}", NoSkillsPastedJD="${statusNoSkillsJd}"`
      );

      // TEST 15: API error protection (unowned/missing resume returns 404, never false match)
      const otherUser = await User.create({
        name: 'Other User',
        email: `chk9_other_${Date.now()}@test.resuprep.internal`,
        password: 'Password123!',
      });
      cleanupUserIds.push(otherUser._id);
      const otherResume = await ResumeBuilder.create({
        user: otherUser._id,
        title: 'Private Other Resume',
        skills: ['React'],
      });
      cleanupResumeIds.push(otherResume._id);

      const resIdor = await httpRequest(`${baseUrl}/jobs/match`, {
        method: 'POST',
        headers: authHeader,
        body: { resumeId: otherResume._id.toString(), jobId: normalJob._id.toString() },
      });
      record(
        15,
        'Unowned resume returns HTTP 404 error cleanly and never generates false results',
        resIdor.status === 404 && resIdor.data?.success === false,
        `IDOR status=${resIdor.status}, success=${resIdor.data?.success}`
      );

      // ─── ACCESSIBILITY, RESPONSIVENESS & ARCHITECTURE ────────────────────────

      // TEST 16: Accessibility, scroll lock, reduced motion, and mobile responsiveness
      const hasAccessibility =
        modalContent.includes('role="dialog"') &&
        modalContent.includes('aria-modal="true"') &&
        modalContent.includes('role="progressbar"') &&
        modalContent.includes('useReducedMotion') &&
        modalContent.includes("document.body.style.overflow = 'hidden'") &&
        jobsContent.includes('Escape');
      const hasResponsiveClasses =
        modalContent.includes('grid-cols-1 sm:grid-cols-2') &&
        modalContent.includes('max-h-[90vh] overflow-y-auto') &&
        modalContent.includes('break-words') &&
        modalContent.includes('w-full sm:w-auto');
      record(
        16,
        'Accessibility (ARIA, scroll lock, Esc, reduced motion) and mobile responsiveness verified',
        hasAccessibility && hasResponsiveClasses,
        `Accessibility=${hasAccessibility}, Mobile single-column & overflow guards=${hasResponsiveClasses}`
      );

      // TEST 17: Architectural integrity (no direct fetch/axios, no localStorage/sessionStorage)
      const noDirectTransport =
        !allFrontendSrc.includes('axios') &&
        !allFrontendSrc.includes('fetch(');
      const noBrowserStorage =
        !allFrontendSrc.includes('localStorage') &&
        !allFrontendSrc.includes('sessionStorage');
      record(
        17,
        'No direct fetch/axios calls and no localStorage/sessionStorage match persistence',
        noDirectTransport && noBrowserStorage,
        `No direct transport=${noDirectTransport}, No storage=${noBrowserStorage}`
      );

      // Summary
      const passedCount = testResults.filter((r) => r.pass).length;
      const totalCount = testResults.length;
      console.log('\n===================================================================');
      console.log(`   CHECKPOINT 9 VERIFICATION RESULTS: ${passedCount}/${totalCount} PASSED`);
      console.log('===================================================================\n');

      if (passedCount === totalCount) {
        console.log('🎉 ALL CHECKPOINT 9 VERIFICATION TESTS PASSED SUCCESSFULLY!\n');
      } else {
        console.error(`⚠️ ${totalCount - passedCount} TESTS FAILED.`);
        process.exitCode = 1;
      }
    } catch (err) {
      console.error('Fatal error during Checkpoint 9 verification:', err);
      process.exitCode = 1;
    } finally {
      try {
        if (cleanupJobIds.length > 0) {
          await Job.deleteMany({ _id: { $in: cleanupJobIds } });
        }
        if (cleanupResumeIds.length > 0) {
          await ResumeBuilder.deleteMany({ _id: { $in: cleanupResumeIds } });
        }
        if (cleanupUserIds.length > 0) {
          await User.deleteMany({ _id: { $in: cleanupUserIds } });
        }
      } catch (cleanupErr) {
        console.error('Cleanup error:', cleanupErr);
      }

      server.close();
      const mongoose = require('mongoose');
      await mongoose.connection.close();
      process.exit(process.exitCode || 0);
    }
  });
}

runCheckpoint9Verification().catch((err) => {
  console.error('Unhandled verification error:', err);
  process.exit(1);
});
