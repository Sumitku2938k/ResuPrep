/**
 * Match Result Helpers
 * Pure deterministic presentation and normalization utilities for Phase 5 Job Matcher results.
 * Strictly preserves backend-calculated values without fabricating scores, breakdowns, or suggestions.
 */

/**
 * Safely clamps a percentage value to [0, 100]. Returns null if non-numeric or missing.
 *
 * @param {*} value - Raw score or percentage value
 * @returns {number|null} Normalized score in [0, 100], or null
 */
export function normalizeScorePercentage(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'boolean') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || Number.isNaN(num)) return null;
  return Math.min(100, Math.max(0, Math.round(num * 10) / 10));
}

/**
 * Safely clamps the final overall matchPercentage to an integer in [0, 100].
 * Returns null when missing or non-numeric.
 *
 * @param {*} value - Backend matchPercentage value
 * @returns {number|null} Integer in [0, 100], or null
 */
export function normalizeOverallMatchPercentage(value) {
  const num = normalizeScorePercentage(value);
  if (num === null) return null;
  return Math.min(100, Math.max(0, Math.round(num)));
}

/**
 * Converts decimal weights (e.g., 0.85 / 0.15 or 1 / 0) or percentage weights (e.g., 85 / 15 or 100 / 0)
 * into clean percentage weights in [0, 100].
 *
 * @param {number|undefined|null} reqWeight - Raw required weight
 * @param {number|undefined|null} prefWeight - Raw preferred weight
 * @returns {{ requiredWeightPct: number|null, preferredWeightPct: number|null }}
 */
export function normalizeWeights(reqWeight, prefWeight) {
  const hasReq = reqWeight !== null && reqWeight !== undefined && Number.isFinite(Number(reqWeight));
  const hasPref = prefWeight !== null && prefWeight !== undefined && Number.isFinite(Number(prefWeight));

  if (!hasReq && !hasPref) {
    return { requiredWeightPct: null, preferredWeightPct: null };
  }

  const r = hasReq ? Number(reqWeight) : 0;
  const p = hasPref ? Number(prefWeight) : 0;

  // Detect decimal format (e.g. 0.85 + 0.15 = 1, or 1 + 0 = 1) vs percentage format (e.g. 85 + 15 = 100)
  const isDecimalFormat = r >= 0 && p >= 0 && r + p > 0 && r + p <= 1.05;

  const toPct = (val) => {
    const scaled = isDecimalFormat ? val * 100 : val;
    return Math.min(100, Math.max(0, Math.round(scaled * 10) / 10));
  };

  return {
    requiredWeightPct: hasReq ? toPct(r) : null,
    preferredWeightPct: hasPref ? toPct(p) : null,
  };
}

/**
 * Normalizes a backend `breakdown` object safely without fabricating missing sections
 * or double-multiplying percentages.
 *
 * @param {Object|null|undefined} breakdown - Backend breakdown object
 * @returns {Object|null} Normalized breakdown view model, or null if absent
 */
export function normalizeBreakdown(breakdown) {
  if (!breakdown || typeof breakdown !== 'object' || Array.isArray(breakdown)) {
    return null;
  }

  const { requiredWeightPct, preferredWeightPct } = normalizeWeights(
    breakdown.requiredWeight,
    breakdown.preferredWeight
  );

  const matchedRequiredCount = Number.isFinite(Number(breakdown.matchedRequiredCount))
    ? Math.max(0, Math.round(Number(breakdown.matchedRequiredCount)))
    : null;
  const totalRequiredCount = Number.isFinite(Number(breakdown.totalRequiredCount))
    ? Math.max(0, Math.round(Number(breakdown.totalRequiredCount)))
    : null;
  const matchedPreferredCount = Number.isFinite(Number(breakdown.matchedPreferredCount))
    ? Math.max(0, Math.round(Number(breakdown.matchedPreferredCount)))
    : null;
  const totalPreferredCount = Number.isFinite(Number(breakdown.totalPreferredCount))
    ? Math.max(0, Math.round(Number(breakdown.totalPreferredCount)))
    : null;

  // Backend sends requiredScore and preferredScore as 0..100 percentages; do NOT multiply by 100 again
  let requiredScorePct = normalizeScorePercentage(breakdown.requiredScore);
  if (
    requiredScorePct === null &&
    matchedRequiredCount !== null &&
    totalRequiredCount !== null &&
    totalRequiredCount > 0
  ) {
    requiredScorePct = Math.round((matchedRequiredCount / totalRequiredCount) * 1000) / 10;
  }

  let preferredScorePct = normalizeScorePercentage(breakdown.preferredScore);
  if (
    preferredScorePct === null &&
    matchedPreferredCount !== null &&
    totalPreferredCount !== null &&
    totalPreferredCount > 0
  ) {
    preferredScorePct = Math.round((matchedPreferredCount / totalPreferredCount) * 1000) / 10;
  }

  const requiredContribution =
    requiredWeightPct !== null && requiredScorePct !== null
      ? Math.round((requiredWeightPct / 100) * requiredScorePct * 10) / 10
      : null;

  const preferredContribution =
    preferredWeightPct !== null && preferredScorePct !== null
      ? Math.round((preferredWeightPct / 100) * preferredScorePct * 10) / 10
      : null;

  return {
    requiredWeightPct,
    preferredWeightPct,
    requiredScorePct,
    preferredScorePct,
    matchedRequiredCount,
    totalRequiredCount,
    matchedPreferredCount,
    totalPreferredCount,
    requiredContribution,
    preferredContribution,
  };
}

/**
 * Normalizes backend `experienceCompatibility` object.
 * Maps actual backend fields: { status, requiredLevel, requiredMinYears, estimatedYears, note }.
 *
 * @param {Object|null|undefined} exp - Backend experienceCompatibility object
 * @returns {Object|null} Normalized experience object, or null if missing
 */
export function normalizeExperienceCompatibility(exp) {
  if (!exp || typeof exp !== 'object' || Array.isArray(exp)) {
    return null;
  }

  const rawStatus = typeof exp.status === 'string' ? exp.status.toLowerCase().trim() : 'unknown';

  const statusMeta = {
    match: {
      status: 'match',
      label: 'Meets Requirement',
      tone: 'success',
    },
    partial: {
      status: 'partial',
      label: 'Close to Requirement',
      tone: 'warning',
    },
    below: {
      status: 'below',
      label: 'Experience Gap',
      tone: 'danger',
    },
    unknown: {
      status: 'unknown',
      label: 'Unspecified / Unknown',
      tone: 'neutral',
    },
  };

  const meta = statusMeta[rawStatus] || statusMeta.unknown;

  const requiredLevel =
    typeof exp.requiredLevel === 'string' && exp.requiredLevel.trim()
      ? exp.requiredLevel.trim()
      : null;

  const requiredMinYears =
    exp.requiredMinYears !== null &&
    exp.requiredMinYears !== undefined &&
    Number.isFinite(Number(exp.requiredMinYears))
      ? Math.max(0, Number(exp.requiredMinYears))
      : null;

  const estimatedYears =
    exp.estimatedYears !== null &&
    exp.estimatedYears !== undefined &&
    Number.isFinite(Number(exp.estimatedYears))
      ? Math.max(0, Number(exp.estimatedYears))
      : null;

  const note =
    typeof exp.note === 'string' && exp.note.trim()
      ? exp.note.trim()
      : typeof exp.message === 'string' && exp.message.trim()
      ? exp.message.trim()
      : null;

  return {
    ...meta,
    requiredLevel,
    requiredMinYears,
    estimatedYears,
    note,
  };
}

/**
 * Resolves the effective match status from both root status and extractedSkills.status.
 * Distinguishes 'no-skills-found', 'insufficient-job-skills', and 'success'.
 *
 * @param {Object|null|undefined} result - Backend match response data
 * @returns {'no-skills-found'|'insufficient-job-skills'|'success'}
 */
export function resolveMatchStatus(result) {
  if (!result || typeof result !== 'object') return 'insufficient-job-skills';
  if (result.extractedSkills?.status === 'no-skills-found' || result.status === 'no-skills-found') {
    return 'no-skills-found';
  }
  if (result.status === 'insufficient-job-skills') {
    return 'insufficient-job-skills';
  }
  return 'success';
}

/**
 * Identifies whether a match result originated from a catalogue job or a pasted JD.
 *
 * @param {Object|null|undefined} result - Match response object
 * @returns {'catalogue'|'pasted'}
 */
export function getResultSourceType(result) {
  if (!result || typeof result !== 'object') return 'catalogue';
  if (result.jobId) return 'catalogue';
  return 'pasted';
}

/**
 * Extracts grounded improvement suggestions ONLY if the backend explicitly provides them.
 * Never fabricates advice or treats missingRequiredSkills as AI suggestions.
 *
 * @param {Object|null|undefined} result - Match response object
 * @returns {string[]} Non-empty array of grounded suggestions, or []
 */
export function getGroundedSuggestions(result) {
  if (!result || typeof result !== 'object') return [];
  const candidates = result.improvementSuggestions || result.suggestions;
  if (!Array.isArray(candidates)) return [];
  return candidates
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

/**
 * Computes deterministic cache key binding a match result to both resumeId and jobId.
 *
 * @param {string|null|undefined} resumeId
 * @param {string|null|undefined} jobId
 * @returns {string|null}
 */
export function getMatchCacheKey(resumeId, jobId) {
  if (!resumeId || !jobId || typeof resumeId !== 'string' || typeof jobId !== 'string') {
    return null;
  }
  return `${resumeId}::${jobId}`;
}

/**
 * Safely retrieves a catalogue match result ONLY if it belongs to BOTH the requested resumeId and jobId.
 * Prevents stale results from leaking across resume switches or job cards.
 *
 * @param {Object} cacheMap - Map of `${resumeId}::${jobId}` -> matchResult
 * @param {string|null|undefined} resumeId - Currently selected resume ID
 * @param {string|null|undefined} jobId - Target job ID
 * @returns {Object|null} Verified match result or null
 */
export function getAssociatedJobMatch(cacheMap, resumeId, jobId) {
  if (!cacheMap || typeof cacheMap !== 'object') return null;
  const key = getMatchCacheKey(resumeId, jobId);
  if (!key) return null;
  const entry = cacheMap[key];
  if (!entry || typeof entry !== 'object') return null;
  if (entry.resumeId && entry.resumeId !== resumeId) return null;
  if (entry.jobId && entry.jobId !== jobId) return null;
  return entry;
}

/**
 * Checks whether a stored result matches the currently active resume ID.
 *
 * @param {Object|null|undefined} result - Match result object
 * @param {string|null|undefined} selectedResumeId - Currently selected resume ID
 * @returns {boolean}
 */
export function isResultForCurrentResume(result, selectedResumeId) {
  if (!result || typeof result !== 'object' || !selectedResumeId) return false;
  if (!result.resumeId) return false;
  return result.resumeId === selectedResumeId;
}
