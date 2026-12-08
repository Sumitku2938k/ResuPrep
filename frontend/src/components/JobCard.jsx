import { motion } from 'framer-motion';
import {
  HiLocationMarker,
  HiBriefcase,
  HiCurrencyDollar,
  HiExternalLink,
  HiSparkles,
  HiRefresh,
  HiEye,
} from 'react-icons/hi';
import {
  normalizeOverallMatchPercentage,
  resolveMatchStatus,
} from '../utils/matchResultHelpers.js';

/**
 * Validates whether a string is a safe external HTTP or HTTPS URL.
 * @param {string} url - Target URL to validate
 * @returns {boolean} True if valid web URL
 */
function isValidWebUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return /^https?:\/\/[^\s$.?#].[^\s]*$/i.test(trimmed);
}

export default function JobCard({
  job,
  index = 0,
  onViewDetails,
  onMatch,
  onViewMatchResult,
  isMatching = false,
  matchResult = null,
  hasSelectedResume = false,
}) {
  if (!job || typeof job !== 'object') return null;

  const title = job.title || 'Untitled Role';
  const company = job.company || 'Confidential Company';
  const logo = job.companyLogo || job.logo || '💼';
  const location = job.location || 'Location Not Specified';
  const jobType = job.jobType || job.type || 'Full-time';
  const workMode = job.workMode || null;
  const category = job.category || null;

  // Seniority / Experience
  const expLevel = job.experience?.level;
  const minYears = typeof job.experience?.min === 'number' ? job.experience.min : null;

  // Salary format (only when actual data exists)
  let salaryText = null;
  if (job.salary?.display && typeof job.salary.display === 'string' && job.salary.display.trim()) {
    salaryText = job.salary.display.trim();
  } else if (typeof job.salary?.min === 'number') {
    const currency = job.salary?.currency || 'USD';
    const minStr = job.salary.min.toLocaleString();
    const maxStr = typeof job.salary?.max === 'number' ? job.salary.max.toLocaleString() : null;
    salaryText = maxStr ? `${currency} ${minStr} - ${maxStr}` : `${currency} ${minStr}+`;
  }

  // Skills: use requiredSkills from backend Job model with fallback to skills
  const skillsList =
    Array.isArray(job.requiredSkills) && job.requiredSkills.length > 0
      ? job.requiredSkills
      : Array.isArray(job.skills)
      ? job.skills
      : [];

  // Match score & status: display calculated match result if available and associated
  const effectiveMatchStatus = matchResult ? resolveMatchStatus(matchResult) : null;
  const calculatedScore = normalizeOverallMatchPercentage(matchResult?.matchPercentage);
  const matchScore =
    calculatedScore !== null
      ? calculatedScore
      : normalizeOverallMatchPercentage(job.matchPercentage ?? job.matchPercent);

  const hasSuccessfulMatch =
    Boolean(matchResult) && effectiveMatchStatus === 'success' && matchScore !== null;
  const hasInsufficientMatch =
    Boolean(matchResult) && effectiveMatchStatus !== 'success';

  // Application URL verification
  const hasValidApplicationUrl = isValidWebUrl(job.applicationUrl);

  const handleMatchButtonClick = () => {
    if (matchResult && onViewMatchResult) {
      onViewMatchResult(matchResult, job);
      return;
    }
    onMatch?.(job);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.05, 0.4), duration: 0.3 }}
      className="glass-card p-5 flex flex-col justify-between h-full"
    >
      <div>
        {/* Header: Logo, Title, Company & Badges */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-3xl flex-shrink-0" aria-hidden="true">
              {logo}
            </span>
            <div className="min-w-0">
              <h3 className="font-heading font-bold text-slate-200 text-base leading-snug truncate">
                {title}
              </h3>
              <p className="text-sm text-slate-400 truncate">{company}</p>
            </div>
          </div>

          {/* Dynamic badge: Match % if successful, Insufficient notice if applicable, otherwise Category */}
          {hasInsufficientMatch ? (
            <span className="badge bg-amber-500/15 text-amber-300 border border-amber-500/30 font-medium px-2.5 py-1 flex-shrink-0 text-[11px]">
              No Job Skills
            </span>
          ) : matchScore !== null ? (
            <span
              className={`badge font-bold px-3 py-1 flex-shrink-0 ${
                matchScore >= 75
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : matchScore >= 50
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              }`}
            >
              {matchScore}% Match
            </span>
          ) : category ? (
            <span className="badge-cyan badge capitalize flex-shrink-0">
              {category}
            </span>
          ) : null}
        </div>

        {/* Metadata items */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400 mb-3">
          <span className="inline-flex items-center gap-1">
            <HiLocationMarker className="text-slate-500" aria-hidden="true" />
            {location}
          </span>
          <span className="inline-flex items-center gap-1">
            <HiBriefcase className="text-slate-500" aria-hidden="true" />
            {jobType}
            {workMode ? ` • ${workMode}` : ''}
          </span>
          {expLevel && (
            <span className="badge bg-dark-300 text-slate-300 capitalize text-[10px] px-2 py-0.5">
              {expLevel} {minYears !== null ? `(${minYears}+ yrs)` : ''}
            </span>
          )}
          {salaryText && (
            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
              <HiCurrencyDollar aria-hidden="true" />
              {salaryText}
            </span>
          )}
        </div>

        {/* Short description preview if available */}
        {(job.shortDescription || job.description) && (
          <p className="text-xs text-slate-400 mb-3 line-clamp-2 leading-relaxed">
            {job.shortDescription || job.description}
          </p>
        )}

        {/* Required Skills Badges */}
        {skillsList.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {skillsList.slice(0, 4).map((skill) => (
              <span key={skill} className="badge-blue badge text-[11px]">
                {skill}
              </span>
            ))}
            {skillsList.length > 4 && (
              <span className="badge bg-dark-300 text-slate-400 text-[10px]">
                +{skillsList.length - 4} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-3 border-t border-white/5 mt-auto">
        <button
          type="button"
          onClick={() => onViewDetails?.(job)}
          className="flex-1 btn-outline text-xs !py-2 text-center"
        >
          View Details
        </button>

        {onMatch && (
          <button
            type="button"
            onClick={handleMatchButtonClick}
            disabled={isMatching}
            className={`flex-1 text-xs !py-2 text-center inline-flex items-center justify-center gap-1.5 transition-all rounded-lg font-medium ${
              matchResult
                ? 'bg-gradient-to-r from-cyan-500/20 to-primary-500/20 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30'
                : 'btn-primary'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
            title={
              !hasSelectedResume
                ? 'Select a resume first to calculate match'
                : matchResult
                ? 'View detailed match breakdown'
                : 'Match your active resume against this job'
            }
          >
            {isMatching ? (
              <>
                <HiRefresh className="animate-spin text-sm" aria-hidden="true" />
                <span>Matching...</span>
              </>
            ) : hasSuccessfulMatch ? (
              <>
                <HiEye className="text-sm text-cyan-400" aria-hidden="true" />
                <span>View Results</span>
              </>
            ) : hasInsufficientMatch ? (
              <>
                <HiEye className="text-sm text-amber-400" aria-hidden="true" />
                <span>View Status</span>
              </>
            ) : (
              <>
                <HiSparkles className="text-sm" aria-hidden="true" />
                <span>Match</span>
              </>
            )}
          </button>
        )}

        {hasValidApplicationUrl ? (
          <a
            href={job.applicationUrl.trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 btn-outline text-xs !py-2 text-center inline-flex items-center justify-center gap-1 hover:text-primary-400 hover:border-primary-400/50"
          >
            Apply Now
            <HiExternalLink className="text-sm" aria-hidden="true" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="flex-1 btn-outline opacity-40 cursor-not-allowed text-xs !py-2 text-slate-500 text-center"
            title="External application link is unavailable for this listing"
          >
            Apply N/A
          </button>
        )}
      </div>
    </motion.div>
  );
}
