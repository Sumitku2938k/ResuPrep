const path = require('path');
const { spawnSync } = require('child_process');

const SUITES = [
  {
    id: 'CP3',
    name: 'Checkpoint 3: Job Model & Seed Verification',
    script: path.join(__dirname, 'verify_job_model_checkpoint3.js'),
  },
  {
    id: 'CP4',
    name: 'Checkpoint 4: Matching Service Unit Tests',
    script: path.join(__dirname, 'verify_job_matcher_checkpoint4.js'),
  },
  {
    id: 'CP5',
    name: 'Checkpoint 5: Job APIs, Auth & Security Integration',
    script: path.join(__dirname, 'verify_job_api_checkpoint5.js'),
  },
  {
    id: 'CP6',
    name: 'Checkpoint 6: Frontend Job API Service',
    script: path.join(__dirname, 'verify_job_api_service_checkpoint6.js'),
  },
  {
    id: 'CP7',
    name: 'Checkpoint 7: Jobs Listing UI Integration',
    script: path.join(__dirname, 'verify_jobs_ui_checkpoint7.js'),
  },
  {
    id: 'CP8',
    name: 'Checkpoint 8: Resume Selection & Matching UI',
    script: path.join(__dirname, 'verify_job_matching_ui_checkpoint8.js'),
  },
  {
    id: 'CP9',
    name: 'Checkpoint 9: Match Results & Explanation UI',
    script: path.join(__dirname, 'verify_job_matching_results_ui_checkpoint9.js'),
  },
];

function extractCounts(output) {
  const matchSlash = output.match(/(\d+)\s*\/\s*(\d+)\s*PASSED/i);
  if (matchSlash) {
    const passed = parseInt(matchSlash[1], 10);
    const total = parseInt(matchSlash[2], 10);
    return { total, passed, failed: Math.max(0, total - passed) };
  }
  const matchTotals = output.match(/Total Tests:\s*(\d+)\s*\|\s*Passed:\s*(\d+)\s*\|\s*Failed:\s*(\d+)/i);
  if (matchTotals) {
    return {
      total: parseInt(matchTotals[1], 10),
      passed: parseInt(matchTotals[2], 10),
      failed: parseInt(matchTotals[3], 10),
    };
  }
  return null;
}

function runPhase5Full() {
  console.log('===================================================================');
  console.log('       RESUPREP - PHASE 5 FULL VERIFICATION ORCHESTRATOR           ');
  console.log('===================================================================\n');

  const results = [];

  for (const suite of SUITES) {
    console.log(`\n▶ Running [${suite.id}] ${suite.name}...`);
    console.log('-------------------------------------------------------------------');

    const child = spawnSync(process.execPath, [suite.script], {
      cwd: path.resolve(__dirname, '..'),
      encoding: 'utf-8',
      stdio: 'pipe',
    });

    const stdout = child.stdout || '';
    const stderr = child.stderr || '';
    if (stdout) process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);

    const exitCode = typeof child.status === 'number' ? child.status : 1;
    const counts = extractCounts(stdout);

    results.push({
      id: suite.id,
      name: suite.name,
      exitCode,
      passedSuite: exitCode === 0,
      counts,
    });
  }

  const passedSuites = results.filter((r) => r.passedSuite).length;
  const failedSuites = results.length - passedSuites;

  let aggregateTests = 0;
  let aggregatePassed = 0;
  let aggregateFailed = 0;

  console.log('\n===================================================================');
  console.log('               PHASE 5 AGGREGATE VERIFICATION SUMMARY              ');
  console.log('===================================================================');

  for (const r of results) {
    const badge = r.passedSuite ? '✅ PASS' : '❌ FAIL';
    const countStr = r.counts ? `${r.counts.passed}/${r.counts.total} tests` : `exit ${r.exitCode}`;
    console.log(`[${r.id}] ${badge} | ${r.name} (${countStr})`);
    if (r.counts) {
      aggregateTests += r.counts.total;
      aggregatePassed += r.counts.passed;
      aggregateFailed += r.counts.failed;
    }
  }

  console.log('-------------------------------------------------------------------');
  console.log(`Suites: ${passedSuites}/${results.length} passed, ${failedSuites} failed, 0 skipped, 0 not-executed`);
  console.log(`Assertions: ${aggregatePassed}/${aggregateTests} passed, ${aggregateFailed} failed`);
  console.log('Note: Live Browser E2E verification is executed separately via Chromium/DevTools.');
  console.log('===================================================================\n');

  process.exit(failedSuites === 0 ? 0 : 1);
}

runPhase5Full();
