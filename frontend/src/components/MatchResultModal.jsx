import { useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  HiX,
  HiBriefcase,
  HiCheckCircle,
  HiExclamationCircle,
  HiInformationCircle,
  HiSparkles,
  HiClipboardCopy,
  HiMinusCircle,
} from 'react-icons/hi';
import {
  normalizeOverallMatchPercentage,
  normalizeBreakdown,
  normalizeExperienceCompatibility,
  resolveMatchStatus,
  getResultSourceType,
  getGroundedSuggestions,
} from '../utils/matchResultHelpers.js';

/**
 * Accessible SVG Circular Progress Ring respecting reduced-motion preferences.
 */
function MatchProgressRing({ percentage, status, shouldReduceMotion }) {
  const safePct = percentage ?? 0;
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (safePct / 100) * circumference;

  const isInsufficient = status !== 'success';
  const strokeColor = isInsufficient
    ? '#94a3b8'
    : safePct >= 75
    ? '#10b981'
    : safePct >= 50
    ? '#06b6d4'
    : '#f59e0b';

  const textColor = isInsufficient
    ? 'text-slate-400'
    : safePct >= 75
    ? 'text-emerald-400'
    : safePct >= 50
    ? 'text-cyan-400'
    : 'text-amber-400';

  return (
    <div
      className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center flex-shrink-0"
      role="progressbar"
      aria-valuenow={safePct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Job match percentage: ${safePct}%`}
    >
      <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth="7"
          className="text-dark-300"
        />
        <motion.circle
          cx="48"
          cy="48"
          r={radius}
          fill="transparent"
          stroke={strokeColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={shouldReduceMotion ? false : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.7, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`text-xl sm:text-2xl font-heading font-black ${textColor}`}>
          {percentage !== null ? `${safePct}%` : 'N/A'}
        </span>
        <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
          {isInsufficient ? 'No Score' : 'Match'}
        </span>
      </div>
    </div>
  );
}

export default function MatchResultModal({ result, onClose, onViewJobDetails }) {
  const shouldReduceMotion = useReducedMotion();

  // Lock background page scroll while modal is open
  useEffect(() => {
    if (!result) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [result]);

  if (!result || typeof result !== 'object') {
    return null;
  }

  const effectiveStatus = resolveMatchStatus(result);
  const sourceType = getResultSourceType(result);
  const overallPct = normalizeOverallMatchPercentage(result.matchPercentage);
  const breakdown = normalizeBreakdown(result.breakdown);
  const experience = normalizeExperienceCompatibility(result.experienceCompatibility);
  const groundedSuggestions = getGroundedSuggestions(result);

  const matchedReq = Array.isArray(result.matchedRequiredSkills) ? result.matchedRequiredSkills : [];
  const missingReq = Array.isArray(result.missingRequiredSkills) ? result.missingRequiredSkills : [];
  const matchedPref = Array.isArray(result.matchedPreferredSkills) ? result.matchedPreferredSkills : [];
  const missingPref = Array.isArray(result.missingPreferredSkills) ? result.missingPreferredSkills : [];
  const partialSkills = Array.isArray(result.partialSkills) ? result.partialSkills : [];

  const hasRequiredSkills = matchedReq.length > 0 || missingReq.length > 0;
  const hasPreferredSkills = matchedPref.length > 0 || missingPref.length > 0;

  const extractedReq = Array.isArray(result.extractedSkills?.requiredSkills)
    ? result.extractedSkills.requiredSkills
    : [];
  const extractedPref = Array.isArray(result.extractedSkills?.preferredSkills)
    ? result.extractedSkills.preferredSkills
    : [];
  const hasExtractedSkills =
    sourceType === 'pasted' && (extractedReq.length > 0 || extractedPref.length > 0);

  return (
    <AnimatePresence>
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={shouldReduceMotion ? false : { opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-modal-title"
      >
        <motion.div
          initial={shouldReduceMotion ? false : { scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={shouldReduceMotion ? false : { scale: 0.96, opacity: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="glass-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-7 space-y-5 relative border border-white/10"
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 p-2 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-white/5 transition-colors"
            aria-label="Close match results dialog"
          >
            <HiX className="w-5 h-5" />
          </button>

          {/* 1. Match Overview Header */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 pb-5 border-b border-white/10 pr-6 sm:pr-8">
            <MatchProgressRing
              percentage={overallPct}
              status={effectiveStatus}
              shouldReduceMotion={shouldReduceMotion}
            />

            <div className="text-center sm:text-left flex-1 min-w-0 w-full">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-400 uppercase tracking-wider">
                  {sourceType === 'pasted' ? (
                    <>
                      <HiClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Custom Pasted Job Description</span>
                    </>
                  ) : (
                    <>
                      <HiSparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Catalogue Job Match</span>
                    </>
                  )}
                </span>
              </div>

              <h2
                id="match-modal-title"
                className="font-heading font-bold text-lg sm:text-2xl text-slate-100 break-words"
              >
                {result.jobTitle || (sourceType === 'pasted' ? 'Custom Job Description' : 'Selected Job')}
              </h2>

              <div className="text-xs text-slate-400 mt-1.5 space-y-0.5">
                {sourceType === 'catalogue' && result.company && (
                  <p>
                    Company: <strong className="text-slate-300">{result.company}</strong>
                  </p>
                )}
                <p>
                  Evaluated Resume:{' '}
                  <strong className="text-slate-300">{result.resumeTitle || 'Untitled Resume'}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Unsuccessful / Edge Status Banners */}
          {effectiveStatus === 'no-skills-found' && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-start gap-3">
              <HiExclamationCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
              <div className="space-y-1">
                <strong className="block font-semibold text-amber-300">
                  No Recognizable Technical Skills Found
                </strong>
                <p className="leading-relaxed text-amber-200/90">
                  No matching technical skills were detected in the pasted job description using our curated taxonomy. Try pasting the technical requirements or qualifications section directly.
                </p>
              </div>
            </div>
          )}

          {effectiveStatus === 'insufficient-job-skills' && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-start gap-3">
              <HiInformationCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
              <div className="space-y-1">
                <strong className="block font-semibold text-amber-300">
                  Insufficient Job Skills for Evaluation
                </strong>
                <p className="leading-relaxed text-amber-200/90">
                  This job posting did not specify required or preferred skills, so a reliable skill alignment score could not be calculated.
                </p>
              </div>
            </div>
          )}

          {/* Pasted JD Extracted Skills Overview */}
          {hasExtractedSkills && (
            <div className="p-4 rounded-xl bg-dark-200/50 border border-white/5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading font-semibold text-slate-200">
                  Extracted Skills From Pasted Text
                </span>
                <span className="text-slate-400">
                  {result.extractedSkills?.extractedSkillsCount ?? extractedReq.length + extractedPref.length}{' '}
                  recognized skills
                </span>
              </div>
              {extractedReq.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-400 mr-1">Required:</span>
                  {extractedReq.map((skill) => (
                    <span
                      key={`ext-req-${skill}`}
                      className="badge bg-dark-300 text-slate-300 text-[11px] break-words"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
              {extractedPref.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-400 mr-1">Preferred:</span>
                  {extractedPref.map((skill) => (
                    <span
                      key={`ext-pref-${skill}`}
                      className="badge bg-dark-300 text-slate-400 text-[11px] break-words"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. Required Skills Section */}
          {effectiveStatus === 'success' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading font-semibold text-slate-200 text-xs sm:text-sm">
                  Required Skills Alignment
                </h3>
                {breakdown && breakdown.totalRequiredCount !== null && (
                  <span className="text-xs text-slate-400 font-mono">
                    {breakdown.matchedRequiredCount ?? matchedReq.length} / {breakdown.totalRequiredCount} matched
                    {breakdown.requiredScorePct !== null ? ` (${breakdown.requiredScorePct}%)` : ''}
                  </span>
                )}
              </div>

              {hasRequiredSkills ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Matched Required */}
                  <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2">
                    <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                      <HiCheckCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                      <span>Matched Required ({matchedReq.length})</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {matchedReq.length > 0 ? (
                        matchedReq.map((skill) => (
                          <span
                            key={`mreq-${skill}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] break-words"
                          >
                            <HiCheckCircle className="w-3 h-3 flex-shrink-0 text-emerald-400" aria-hidden="true" />
                            <span>{skill}</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          No required skills matched
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Missing Required */}
                  <div className="p-3.5 rounded-xl bg-red-500/5 border border-red-500/20 space-y-2">
                    <div className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                      <HiExclamationCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                      <span>Missing Required ({missingReq.length})</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {missingReq.length > 0 ? (
                        missingReq.map((skill) => (
                          <span
                            key={`xreq-${skill}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500/15 text-red-300 border border-red-500/30 text-[11px] break-words"
                          >
                            <HiExclamationCircle className="w-3 h-3 flex-shrink-0 text-red-400" aria-hidden="true" />
                            <span>{skill}</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-emerald-400 italic">
                          All required skills matched!
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-dark-200/50 border border-white/5 text-xs text-slate-400">
                  No required skills were explicitly listed for this role.
                </div>
              )}
            </div>
          )}

          {/* 3. Preferred Skills Section */}
          {effectiveStatus === 'success' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading font-semibold text-slate-200 text-xs sm:text-sm">
                  Preferred Skills Alignment
                </h3>
                {breakdown && breakdown.totalPreferredCount !== null && breakdown.totalPreferredCount > 0 && (
                  <span className="text-xs text-slate-400 font-mono">
                    {breakdown.matchedPreferredCount ?? matchedPref.length} / {breakdown.totalPreferredCount} matched
                    {breakdown.preferredScorePct !== null ? ` (${breakdown.preferredScorePct}%)` : ''}
                  </span>
                )}
              </div>

              {hasPreferredSkills ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Matched Preferred */}
                  <div className="p-3.5 rounded-xl bg-cyan-500/5 border border-cyan-500/20 space-y-2">
                    <div className="text-xs font-semibold text-cyan-400 flex items-center gap-1.5">
                      <HiCheckCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                      <span>Matched Preferred ({matchedPref.length})</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {matchedPref.length > 0 ? (
                        matchedPref.map((skill) => (
                          <span
                            key={`mpref-${skill}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[11px] break-words"
                          >
                            <HiCheckCircle className="w-3 h-3 flex-shrink-0 text-cyan-400" aria-hidden="true" />
                            <span>{skill}</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          No preferred skills matched
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Missing Preferred */}
                  <div className="p-3.5 rounded-xl bg-dark-200/70 border border-white/10 space-y-2">
                    <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <HiMinusCircle className="w-4 h-4 flex-shrink-0 text-slate-400" aria-hidden="true" />
                      <span>Absent Preferred ({missingPref.length})</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {missingPref.length > 0 ? (
                        missingPref.map((skill) => (
                          <span
                            key={`xpref-${skill}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-dark-300 text-slate-300 border border-white/5 text-[11px] break-words"
                          >
                            <HiMinusCircle className="w-3 h-3 flex-shrink-0 text-slate-400" aria-hidden="true" />
                            <span>{skill}</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-cyan-400 italic">
                          All preferred skills matched!
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-dark-200/50 border border-white/5 text-xs text-slate-400">
                  No preferred or bonus skills were specified for this role.
                </div>
              )}
            </div>
          )}

          {/* Optional Partial Skills (Only shown when backend returns real data) */}
          {partialSkills.length > 0 && (
            <div className="p-3.5 rounded-xl bg-dark-200/60 border border-white/5 space-y-2 text-xs">
              <span className="font-semibold text-slate-300 block">Partial Skill Overlaps</span>
              <div className="flex flex-wrap gap-2">
                {partialSkills.map((p, i) => (
                  <span key={i} className="badge bg-dark-300 text-slate-300 text-[11px]">
                    {p.resumeSkill} ~ {p.jobSkill} ({Math.round((p.ratio || 0) * 100)}%)
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 4. Scoring Breakdown (Only rendered when backend provides breakdown) */}
          {effectiveStatus === 'success' && breakdown && (
            <div className="space-y-3 p-4 rounded-xl bg-dark-200/60 border border-white/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading font-semibold text-slate-200 text-xs tracking-wider uppercase">
                  Score Contribution Breakdown
                </h3>
                {breakdown.requiredWeightPct !== null && breakdown.preferredWeightPct !== null && (
                  <span className="text-[11px] text-slate-400">
                    Weights: {breakdown.requiredWeightPct}% Required / {breakdown.preferredWeightPct}% Preferred
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Required Contribution */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-300 font-medium">
                      Required{breakdown.requiredWeightPct !== null ? ` (${breakdown.requiredWeightPct}% weight)` : ''}
                    </span>
                    <span className="text-slate-400 font-mono text-[11px]">
                      {breakdown.requiredScorePct !== null ? `${breakdown.requiredScorePct}%` : '—'}
                      {breakdown.requiredContribution !== null ? ` (+${breakdown.requiredContribution})` : ''}
                    </span>
                  </div>
                  <div
                    className="w-full bg-dark-300 h-2 rounded-full overflow-hidden"
                    role="progressbar"
                    aria-valuenow={breakdown.requiredScorePct ?? 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Required skills match rate"
                  >
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${breakdown.requiredScorePct ?? 0}%` }}
                    />
                  </div>
                </div>

                {/* Preferred Contribution */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-300 font-medium">
                      Preferred{breakdown.preferredWeightPct !== null ? ` (${breakdown.preferredWeightPct}% weight)` : ''}
                    </span>
                    <span className="text-slate-400 font-mono text-[11px]">
                      {breakdown.totalPreferredCount === 0
                        ? 'N/A'
                        : breakdown.preferredScorePct !== null
                        ? `${breakdown.preferredScorePct}%`
                        : '—'}
                      {breakdown.totalPreferredCount !== 0 && breakdown.preferredContribution !== null
                        ? ` (+${breakdown.preferredContribution})`
                        : ''}
                    </span>
                  </div>
                  <div
                    className="w-full bg-dark-300 h-2 rounded-full overflow-hidden"
                    role="progressbar"
                    aria-valuenow={breakdown.preferredScorePct ?? 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Preferred skills match rate"
                  >
                    <div
                      className="bg-cyan-500 h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${breakdown.totalPreferredCount === 0 ? 0 : breakdown.preferredScorePct ?? 0}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                {breakdown.totalPreferredCount === 0 && breakdown.requiredWeightPct === 100
                  ? 'Because no preferred skills were specified, your overall score reflects 100% of required skills matched.'
                  : breakdown.totalRequiredCount === 0 && breakdown.preferredWeightPct === 100
                  ? 'Because no required skills were specified, your overall score reflects 100% of preferred skills matched.'
                  : breakdown.requiredWeightPct !== null && breakdown.preferredWeightPct !== null
                  ? `Weighted total combines ${breakdown.requiredWeightPct}% of your required-skill match rate with ${breakdown.preferredWeightPct}% of your preferred-skill match rate, rounded to the nearest whole percent.`
                  : 'Weighted skill breakdown provided by the matching service.'}
              </p>
            </div>
          )}

          {/* 5. Experience Compatibility */}
          {experience && (
            <div className="p-4 rounded-xl bg-dark-200/60 border border-white/5 flex items-start gap-3">
              <div
                className={`p-2 rounded-lg flex-shrink-0 text-base ${
                  experience.tone === 'success'
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : experience.tone === 'warning'
                    ? 'bg-amber-500/10 text-amber-400'
                    : experience.tone === 'danger'
                    ? 'bg-red-500/10 text-red-400'
                    : 'bg-dark-300 text-slate-400'
                }`}
              >
                <HiBriefcase aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-heading font-semibold text-slate-200 text-xs sm:text-sm">
                    Experience Compatibility
                  </h4>
                  <span
                    className={`badge text-[10px] ${
                      experience.tone === 'success'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : experience.tone === 'warning'
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        : experience.tone === 'danger'
                        ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                        : 'bg-dark-300 text-slate-300 border border-white/10'
                    }`}
                  >
                    {experience.label}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                  {experience.requiredLevel && (
                    <span>
                      Target Level: <strong className="text-slate-300 capitalize">{experience.requiredLevel}</strong>
                    </span>
                  )}
                  {experience.requiredMinYears !== null && (
                    <span>
                      Minimum Required:{' '}
                      <strong className="text-slate-300">{experience.requiredMinYears}+ yrs</strong>
                    </span>
                  )}
                  <span>
                    Estimated From Resume:{' '}
                    <strong className="text-slate-300">
                      {experience.estimatedYears !== null ? `~${experience.estimatedYears} yrs` : 'Unknown'}
                    </strong>
                  </span>
                </div>

                {experience.note && (
                  <p className="text-xs text-slate-400 leading-relaxed">{experience.note}</p>
                )}

                <p className="text-[11px] text-slate-500">
                  Note: Resume experience is estimated from listed entry dates and is not independently verified employment history.
                </p>
              </div>
            </div>
          )}

          {/* 6. Grounded Suggestions (Only if backend explicitly returned them) OR Factual Missing-Skills Summary */}
          {groundedSuggestions.length > 0 ? (
            <div className="p-4 rounded-xl bg-primary-500/5 border border-primary-500/20 space-y-2">
              <h3 className="font-heading font-semibold text-primary-300 text-xs sm:text-sm flex items-center gap-1.5">
                <HiSparkles className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                <span>Backend Match Notes</span>
              </h3>
              <ul className="list-disc list-inside space-y-1 text-xs text-slate-300">
                {groundedSuggestions.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          ) : effectiveStatus === 'success' && missingReq.length > 0 ? (
            <div className="p-3.5 rounded-xl bg-dark-200/50 border border-white/5 text-xs text-slate-300 leading-relaxed">
              <strong className="text-slate-200">Missing Required Skills Summary:</strong>{' '}
              {missingReq.length} required {missingReq.length === 1 ? 'skill' : 'skills'} ({missingReq.join(', ')}) from this posting did not match entries in your selected resume&apos;s skills or project technologies.
            </div>
          ) : null}

          {/* 7. Honest Deterministic Disclaimer */}
          <div className="p-3 rounded-xl bg-dark-300/40 border border-white/5 text-[11px] text-slate-400 leading-relaxed">
            <strong>Disclaimer:</strong> This score represents deterministic skill alignment between your selected resume and the job requirements. It is informational only and does not guarantee interview selection or employment.
          </div>

          {/* Modal Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-white/5">
            {sourceType === 'catalogue' && result.jobId && onViewJobDetails && (
              <button
                type="button"
                onClick={() => onViewJobDetails(result.jobId)}
                className="btn-outline text-xs !py-2.5 !px-4 w-full sm:w-auto text-center"
              >
                View Full Job Details
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="btn-primary text-xs !py-2.5 !px-6 w-full sm:w-auto sm:ml-auto"
            >
              Close
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
