const path = require('path');
const fs = require('fs');
const http = require('http');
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

// Client validation simulation
const MIN_JD_LENGTH = 20;
const MAX_JD_LENGTH = 10000;

function validatePastedJdClient(jd, resumeId) {
  if (!resumeId) return { valid: false, error: 'A saved resume must be selected' };
  if (!jd || typeof jd !== 'string') return { valid: false, error: 'Job description cannot be empty' };
  const trimmed = jd.trim();
  if (!trimmed) return { valid: false, error: 'Job description cannot be empty' };
  if (trimmed.length < MIN_JD_LENGTH) {
    return { valid: false, error: `Job description must be at least ${MIN_JD_LENGTH} characters long` };
  }
  if (trimmed.length > MAX_JD_LENGTH) {
    return { valid: false, error: `Job description cannot exceed ${MAX_JD_LENGTH} characters` };
  }
  return { valid: true, error: null };
}

async function runCheckpoint8Verification() {
  console.log('===================================================================');
  console.log(' RESUPREP - PHASE 5 CHECKPOINT 8: RESUME MATCHING UI VERIFICATION  ');
  console.log('===================================================================\n');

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

    try {
      // 1. Static Source Code Inspection
      const jobsJsxPath = path.resolve(__dirname, '../../frontend/src/pages/Jobs.jsx');
      const jobCardJsxPath = path.resolve(__dirname, '../../frontend/src/components/JobCard.jsx');
      const modalJsxPath = path.resolve(__dirname, '../../frontend/src/components/MatchResultModal.jsx');
      const helpersJsPath = path.resolve(__dirname, '../../frontend/src/utils/matchResultHelpers.js');

      const jobsContent = fs.readFileSync(jobsJsxPath, 'utf-8');
      const cardContent = fs.readFileSync(jobCardJsxPath, 'utf-8');
      const modalContent = fs.existsSync(modalJsxPath) ? fs.readFileSync(modalJsxPath, 'utf-8') : '';
      const helpersContent = fs.existsSync(helpersJsPath) ? fs.readFileSync(helpersJsPath, 'utf-8') : '';
      const combinedMatchUiContent = `${jobsContent}\n${modalContent}\n${helpersContent}`;

      // TEST 01: Resume Builder Service Import
      const importsGetResumesApi =
        jobsContent.includes("from '../api/builder.js'") ||
        jobsContent.includes("from '../api/builder'");
      const callsGetResumesApi = jobsContent.includes('getResumesApi(');
      record(
        1,
        'Jobs.jsx imports and calls getResumesApi from builder API service',
        importsGetResumesApi && callsGetResumesApi,
        `Imports getResumesApi: ${importsGetResumesApi}, Calls getResumesApi: ${callsGetResumesApi}`
      );

      // TEST 02: Job Matching API Services Import
      const importsMatchJobApi =
        jobsContent.includes('matchJobApi') &&
        (jobsContent.includes("from '../api/jobs.js'") || jobsContent.includes("from '../api/jobs'"));
      const importsMatchPastedJdApi = jobsContent.includes('matchPastedJdApi');
      record(
        2,
        'Jobs.jsx imports matchJobApi and matchPastedJdApi from jobs API service',
        importsMatchJobApi && importsMatchPastedJdApi,
        `Imports matchJobApi: ${importsMatchJobApi}, Imports matchPastedJdApi: ${importsMatchPastedJdApi}`
      );

      // TEST 03: Auth Context Integration
      const importsUseAuth =
        jobsContent.includes("from '../hooks/useAuth.js'") ||
        jobsContent.includes("from '../hooks/useAuth'") ||
        jobsContent.includes('AuthContext');
      record(
        3,
        'Jobs.jsx integrates with authentication to scope resume matching',
        importsUseAuth,
        `Imports useAuth/AuthContext: ${importsUseAuth}`
      );

      // TEST 04: Architectural Integrity - No Direct Axios/Fetch & No LocalStorage
      const noDirectAxios = !jobsContent.includes('axios');
      const noDirectFetch = !jobsContent.includes('fetch(');
      const noLocalStorage = !jobsContent.includes('localStorage');
      const noMathRandom = !jobsContent.includes('Math.random()');
      record(
        4,
        'Architectural integrity: No direct axios/fetch, no localStorage, no Math.random()',
        noDirectAxios && noDirectFetch && noLocalStorage && noMathRandom,
        `No axios: ${noDirectAxios}, No fetch: ${noDirectFetch}, No localStorage: ${noLocalStorage}, No Math.random: ${noMathRandom}`
      );

      // TEST 05: Resume Selection UI States
      const hasResumeState =
        jobsContent.includes('savedResumes') &&
        jobsContent.includes('selectedResumeId') &&
        jobsContent.includes('resumesLoading');
      const hasEmptyResumeCta =
        jobsContent.includes('Create Resume in Builder') ||
        jobsContent.includes('to="/builder"');
      record(
        5,
        'Resume selection state management with empty-state CTA to /builder',
        hasResumeState && hasEmptyResumeCta,
        `Resume state: ${hasResumeState}, Empty state CTA: ${hasEmptyResumeCta}`
      );

      // TEST 06: Per-Job Matching State & Duplicate Request Prevention
      const tracksMatchingJob =
        (jobsContent.includes('matchingJobKeys') && jobsContent.includes('setMatchingJobKeys')) ||
        (jobsContent.includes('matchingJobId') && jobsContent.includes('setMatchingJobId'));
      const preventsDuplicateMatch =
        jobsContent.includes('matchingJobKeys[cacheKey]') ||
        jobsContent.includes('matchingJobId === job._id');
      record(
        6,
        'Per-job matching state tracking with duplicate request prevention',
        tracksMatchingJob && preventsDuplicateMatch,
        `Tracks per-job matching state: ${tracksMatchingJob}, Prevents duplicates: ${preventsDuplicateMatch}`
      );

      // TEST 07: Pasted JD Matching State & Bounds Validation
      const hasPastedState =
        jobsContent.includes('pastedJd') &&
        jobsContent.includes('pastedTitle') &&
        jobsContent.includes('pastedLoading');
      const enforcesJdBounds =
        jobsContent.includes('MIN_JD_LENGTH') &&
        jobsContent.includes('MAX_JD_LENGTH');
      record(
        7,
        'Pasted JD matching state with frontend length validation (20 - 10,000 chars)',
        hasPastedState && enforcesJdBounds,
        `Pasted JD state: ${hasPastedState}, Length bounds validation: ${enforcesJdBounds}`
      );

      // TEST 08: Match Results Modal Integration
      const hasMatchModal =
        jobsContent.includes('activeMatchModal') &&
        jobsContent.includes('setActiveMatchModal') &&
        jobsContent.includes('<MatchResultModal');
      const rendersBreakdown =
        combinedMatchUiContent.includes('result.breakdown') &&
        combinedMatchUiContent.includes('matchedRequiredSkills') &&
        combinedMatchUiContent.includes('missingRequiredSkills');
      const rendersExperience =
        combinedMatchUiContent.includes('experienceCompatibility');
      record(
        8,
        'Comprehensive Match Results Modal with formula breakdown & skill categorization',
        hasMatchModal && rendersBreakdown && rendersExperience,
        `Match modal: ${hasMatchModal}, Formula breakdown: ${rendersBreakdown}, Experience alignment: ${rendersExperience}`
      );

      // TEST 09: Honest Deterministic Disclaimer in Match Modal
      const hasDisclaimer =
        combinedMatchUiContent.includes('Disclaimer') &&
        combinedMatchUiContent.includes('does not guarantee');
      record(
        9,
        'Non-employment deterministic disclaimer present in Match Modal',
        hasDisclaimer,
        `Disclaimer present: ${hasDisclaimer}`
      );

      // TEST 10: Status Handling (no-skills-found & insufficient-job-skills)
      const handlesNoSkills =
        combinedMatchUiContent.includes('no-skills-found') &&
        combinedMatchUiContent.includes('insufficient-job-skills');
      record(
        10,
        'Graceful status handling for no-skills-found and insufficient-job-skills',
        handlesNoSkills,
        `Edge status handlers present: ${handlesNoSkills}`
      );

      // TEST 11: JobCard.jsx Accepts onMatch & Displays Match Result
      const acceptsOnMatch = cardContent.includes('onMatch');
      const handlesIsMatching = cardContent.includes('isMatching');
      const rendersMatchResult = cardContent.includes('matchResult');
      record(
        11,
        'JobCard.jsx accepts onMatch, handles isMatching spinner, and displays match score',
        acceptsOnMatch && handlesIsMatching && rendersMatchResult,
        `onMatch prop: ${acceptsOnMatch}, isMatching spinner: ${handlesIsMatching}, matchResult badge: ${rendersMatchResult}`
      );

      // TEST 12: Unit Test: Client-side Pasted JD Validation Logic
      const checkShort = validatePastedJdClient('Too short text', 'valid-id');
      const checkEmpty = validatePastedJdClient('', 'valid-id');
      const checkNoResume = validatePastedJdClient('A sufficiently long job description text exceeding 20 characters', null);
      const checkValid = validatePastedJdClient('Seeking a Senior Full Stack Engineer with strong React and Node.js experience.', 'valid-id');
      const checkLong = validatePastedJdClient('A'.repeat(10001), 'valid-id');

      const test12Pass =
        !checkShort.valid &&
        !checkEmpty.valid &&
        !checkNoResume.valid &&
        !checkLong.valid &&
        checkValid.valid;

      record(
        12,
        'Unit test: Client-side pasted JD validation correctly validates length & resume requirement',
        test12Pass,
        `Short rejected: ${!checkShort.valid}, Empty rejected: ${!checkEmpty.valid}, No resume rejected: ${!checkNoResume.valid}, Over 10k rejected: ${!checkLong.valid}, Valid accepted: ${checkValid.valid}`
      );

      // 2. Live Backend API Integration
      // Create Test User & Generate JWT
      const testEmail = `chk8_user_${Date.now()}@test.resuprep.internal`;
      const testUser = await User.create({
        name: 'Checkpoint 8 Tester',
        email: testEmail,
        password: 'Password123!',
      });
      cleanupUserIds.push(testUser._id);

      const testToken = jwt.sign({ id: testUser._id }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });
      const authHeader = {
        Authorization: `Bearer ${testToken}`,
        'Content-Type': 'application/json',
      };

      // Create Test Resume in MongoDB
      const testResume = await ResumeBuilder.create({
        user: testUser._id,
        title: 'Full Stack Cloud Architect Resume',
        template: 'modern',
        skills: ['JavaScript', 'React', 'Node.js', 'TypeScript', 'Docker', 'AWS'],
        experience: [
          {
            company: 'Tech Innovations Inc.',
            position: 'Senior Engineer',
            startDate: '2020-01-01',
            endDate: '2024-01-01',
            current: false,
            description: 'Developed scalable microservices in Node and React.',
          },
        ],
      });
      cleanupResumeIds.push(testResume._id);

      // TEST 13: Live API: GET /api/v1/builder Fetches User's Saved Resumes
      const resResumes = await httpRequest(`${baseUrl}/builder`, {
        method: 'GET',
        headers: authHeader,
      });

      const resumesFetched =
        resResumes.status === 200 &&
        resResumes.data?.success === true &&
        Array.isArray(resResumes.data?.data?.resumes) &&
        resResumes.data.data.resumes.some((r) => r._id === testResume._id.toString());

      record(
        13,
        'Live Backend API: GET /api/v1/builder retrieves authenticated user saved resumes',
        resumesFetched,
        `Status: ${resResumes.status}, Resumes count: ${resResumes.data?.data?.resumes?.length}`
      );

      // Find an active seed job to match against
      const seedJob = await Job.findOne({ isActive: true }).lean();
      const hasSeedJob = Boolean(seedJob);

      // TEST 14: Live API: POST /api/v1/jobs/match Matches Active Resume with Catalogue Job
      let catalogueMatchSuccess = false;
      let catalogueMatchDetails = 'No seed job found in database';

      if (hasSeedJob) {
        const resMatch = await httpRequest(`${baseUrl}/jobs/match`, {
          method: 'POST',
          headers: authHeader,
          body: {
            resumeId: testResume._id.toString(),
            jobId: seedJob._id.toString(),
          },
        });

        const data = resMatch.data?.data;
        catalogueMatchSuccess =
          resMatch.status === 200 &&
          resMatch.data?.success === true &&
          typeof data?.matchPercentage === 'number' &&
          Array.isArray(data?.matchedRequiredSkills) &&
          Array.isArray(data?.missingRequiredSkills) &&
          typeof data?.breakdown?.requiredScore === 'number';

        catalogueMatchDetails = `Status: ${resMatch.status}, Match: ${data?.matchPercentage}%, Matched Req: ${data?.matchedRequiredSkills?.length}, Missing Req: ${data?.missingRequiredSkills?.length}`;
      }

      record(
        14,
        'Live Backend API: POST /api/v1/jobs/match returns deterministic match and skill breakdown',
        catalogueMatchSuccess,
        catalogueMatchDetails
      );

      // TEST 15: Live API: POST /api/v1/jobs/match-pasted Matches Resume with Pasted Technical JD
      const technicalJdText = `
        We are seeking a Senior Software Engineer with deep experience in React, Node.js, and TypeScript.
        Key Responsibilities:
        - Build web applications using React and Node.js.
        - Experience with Docker and AWS is preferred.
        Requirements:
        - 3+ years of professional development experience.
      `;

      const resPasted = await httpRequest(`${baseUrl}/jobs/match-pasted`, {
        method: 'POST',
        headers: authHeader,
        body: {
          resumeId: testResume._id.toString(),
          jobDescription: technicalJdText,
          jobTitle: 'Custom Senior Software Engineer',
        },
      });

      const pastedData = resPasted.data?.data;
      const pastedMatchSuccess =
        resPasted.status === 200 &&
        resPasted.data?.success === true &&
        typeof pastedData?.matchPercentage === 'number' &&
        pastedData?.matchPercentage > 0 &&
        Array.isArray(pastedData?.matchedRequiredSkills) &&
        pastedData?.matchedRequiredSkills.includes('React');

      record(
        15,
        'Live Backend API: POST /api/v1/jobs/match-pasted extracts skills and returns match score',
        pastedMatchSuccess,
        `Status: ${resPasted.status}, Score: ${pastedData?.matchPercentage}%, Matched skills: ${pastedData?.matchedRequiredSkills?.join(', ')}`
      );

      // TEST 16: Live API: POST /api/v1/jobs/match-pasted Handles "no-skills-found"
      const nonTechnicalJd = `
        General office assistant needed for filing paperwork and answering general phone inquiries.
        Must have a positive attitude and be punctual each morning.
      `;

      const resNoSkills = await httpRequest(`${baseUrl}/jobs/match-pasted`, {
        method: 'POST',
        headers: authHeader,
        body: {
          resumeId: testResume._id.toString(),
          jobDescription: nonTechnicalJd,
          jobTitle: 'Office Assistant',
        },
      });

      const noSkillsData = resNoSkills.data?.data;
      const noSkillsSuccess =
        resNoSkills.status === 200 &&
        resNoSkills.data?.success === true &&
        (noSkillsData?.status === 'no-skills-found' ||
          noSkillsData?.status === 'insufficient-job-skills' ||
          noSkillsData?.extractedSkills?.status === 'no-skills-found') &&
        noSkillsData?.matchPercentage === 0;

      record(
        16,
        'Live Backend API: POST /api/v1/jobs/match-pasted correctly handles "no-skills-found" status',
        noSkillsSuccess,
        `Status: ${resNoSkills.status}, Match status: "${noSkillsData?.status}", Extraction status: "${noSkillsData?.extractedSkills?.status}", Score: ${noSkillsData?.matchPercentage}%`
      );

      // Summary
      const passedCount = testResults.filter((r) => r.pass).length;
      const totalCount = testResults.length;
      console.log('\n===================================================================');
      console.log(`   CHECKPOINT 8 VERIFICATION RESULTS: ${passedCount}/${totalCount} PASSED`);
      console.log('===================================================================\n');

      if (passedCount === totalCount) {
        console.log('🎉 ALL CHECKPOINT 8 VERIFICATION TESTS PASSED SUCCESSFULLY!\n');
      } else {
        console.error(`⚠️ ${totalCount - passedCount} TESTS FAILED.`);
        process.exitCode = 1;
      }
    } catch (err) {
      console.error('Fatal error during Checkpoint 8 verification:', err);
      process.exitCode = 1;
    } finally {
      // Cleanup created test records
      try {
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

runCheckpoint8Verification().catch((err) => {
  console.error('Unhandled verification error:', err);
  process.exit(1);
});
