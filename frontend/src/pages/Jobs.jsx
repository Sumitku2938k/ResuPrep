import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HiSearch,
  HiX,
  HiRefresh,
  HiBriefcase,
  HiLocationMarker,
  HiCurrencyDollar,
  HiExternalLink,
  HiExclamationCircle,
  HiCheckCircle,
  HiDocumentText,
  HiSparkles,
  HiClipboardCopy,
  HiCheck,
  HiInformationCircle,
} from 'react-icons/hi';
import toast from 'react-hot-toast';
import JobCard from '../components/JobCard';
import {
  getJobsApi,
  matchJobApi,
  matchPastedJdApi,
  MIN_JD_LENGTH,
  MAX_JD_LENGTH,
} from '../api/jobs.js';
import { getResumesApi } from '../api/builder.js';
import { useAuth } from '../hooks/useAuth.js';

// Backend supported category values matching Mongoose Job model enum
const categories = [
  { id: 'all', label: 'All Jobs' },
  { id: 'tech', label: 'Tech' },
  { id: 'data', label: 'Data & AI' },
  { id: 'design', label: 'Design' },
  { id: 'product', label: 'Product' },
  { id: 'business', label: 'Business' },
  { id: 'devops', label: 'DevOps & Cloud' },
];

/**
 * Validates whether a string is a safe external HTTP or HTTPS URL.
 */
function isValidWebUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return /^https?:\/\/[^\s$.?#].[^\s]*$/i.test(trimmed);
}

export default function Jobs() {
  const { user } = useAuth();

  // Active view tab: 'catalogue' | 'pasted-jd'
  const [activeTab, setActiveTab] = useState('catalogue');

  // Resume Selection State
  const [savedResumes, setSavedResumes] = useState([]);
  const [resumesLoading, setResumesLoading] = useState(false);
  const [resumesError, setResumesError] = useState(null);
  const [selectedResumeId, setSelectedResumeId] = useState(null);

  // Active selected resume object
  const selectedResume =
    savedResumes.find((r) => r._id === selectedResumeId) ||
    (savedResumes.length > 0 ? savedResumes[0] : null);

  // Catalogue Jobs State
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Search and filter state
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  // Pagination state
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    pages: 1,
  });

  // Selected job for detail modal
  const [selectedJob, setSelectedJob] = useState(null);

  // Matching State (In-memory React state only - unpersisted)
  const [matchingJobId, setMatchingJobId] = useState(null);
  const [jobMatchResults, setJobMatchResults] = useState({});
  const [activeMatchModal, setActiveMatchModal] = useState(null);

  // Pasted JD Matching State
  const [pastedTitle, setPastedTitle] = useState('');
  const [pastedJd, setPastedJd] = useState('');
  const [pastedLoading, setPastedLoading] = useState(false);
  const [pastedError, setPastedError] = useState(null);
  const [pastedValidation, setPastedValidation] = useState(null);
  const [lastPastedResult, setLastPastedResult] = useState(null);

  // Fetch authenticated user's saved resumes
  const fetchResumes = useCallback(async () => {
    if (!user) {
      setSavedResumes([]);
      setSelectedResumeId(null);
      return;
    }

    setResumesLoading(true);
    setResumesError(null);
    try {
      const res = await getResumesApi();
      if (res?.success && Array.isArray(res?.data?.resumes)) {
        setSavedResumes(res.data.resumes);
        if (res.data.resumes.length > 0) {
          setSelectedResumeId((prev) => {
            const exists = res.data.resumes.some((r) => r._id === prev);
            return exists ? prev : res.data.resumes[0]._id;
          });
        } else {
          setSelectedResumeId(null);
        }
      } else {
        setSavedResumes([]);
        setSelectedResumeId(null);
      }
    } catch (err) {
      setResumesError(err?.message || 'Failed to load saved resumes');
      setSavedResumes([]);
      setSelectedResumeId(null);
    } finally {
      setResumesLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchResumes();
  }, [fetchResumes]);

  // Debounce search input by 350ms to prevent excessive API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Main data fetching function for job catalogue
  const fetchJobs = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page: targetPage,
          limit: 10,
        };

        if (activeCategory && activeCategory !== 'all') {
          params.category = activeCategory;
        }

        if (debouncedSearch) {
          params.search = debouncedSearch;
        }

        const res = await getJobsApi(params);
        if (res?.success && Array.isArray(res?.data?.jobs)) {
          setJobs(res.data.jobs);
          if (res.data.pagination) {
            setPagination(res.data.pagination);
          }
        } else {
          setJobs([]);
        }
      } catch (err) {
        setError(
          err?.message || 'Failed to fetch job listings. Please check your backend connection.'
        );
        setJobs([]);
      } finally {
        setLoading(false);
      }
    },
    [activeCategory, debouncedSearch, page]
  );

  // Trigger fetch when category or debounced search changes (resets to page 1)
  useEffect(() => {
    setPage(1);
    fetchJobs(1);
  }, [activeCategory, debouncedSearch, fetchJobs]);

  // Escape key dismiss handler for modals
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedJob(null);
        setActiveMatchModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handle page pagination change
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.pages && newPage !== page) {
      setPage(newPage);
      fetchJobs(newPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Clear all filters
  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setActiveCategory('all');
    setPage(1);
  };

  // Handle Match action on a catalogue job
  const handleMatchJob = async (job) => {
    if (!user) {
      toast.error('Please log in to match your resume with job openings.');
      return;
    }

    if (!selectedResume) {
      if (savedResumes.length === 0) {
        toast.error('No saved resumes found. Please create a resume in the Builder first.');
      } else {
        toast.error('Please select an active resume first.');
      }
      return;
    }

    // Prevent duplicate request for the same job while pending
    if (matchingJobId === job._id) return;

    setMatchingJobId(job._id);
    try {
      const res = await matchJobApi({
        resumeId: selectedResume._id,
        jobId: job._id,
      });

      if (res?.success && res?.data) {
        setJobMatchResults((prev) => ({
          ...prev,
          [job._id]: res.data,
        }));
        setActiveMatchModal(res.data);
        toast.success(`Matched ${res.data.matchPercentage}% with ${job.title}!`);
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to calculate job match. Please try again.');
    } finally {
      setMatchingJobId(null);
    }
  };

  // Handle Pasted JD Match submission
  const handleMatchPastedJd = async (e) => {
    if (e) e.preventDefault();
    setPastedValidation(null);
    setPastedError(null);

    if (!user) {
      setPastedValidation('Please log in with your ResuPrep account to match custom job descriptions.');
      return;
    }

    if (!selectedResume) {
      setPastedValidation('Please select or create an active resume first before matching.');
      return;
    }

    const trimmedJd = pastedJd.trim();
    if (!trimmedJd) {
      setPastedValidation('Job description cannot be empty.');
      return;
    }

    if (trimmedJd.length < MIN_JD_LENGTH) {
      setPastedValidation(
        `Job description must be at least ${MIN_JD_LENGTH} characters long (currently ${trimmedJd.length}).`
      );
      return;
    }

    if (trimmedJd.length > MAX_JD_LENGTH) {
      setPastedValidation(
        `Job description cannot exceed ${MAX_JD_LENGTH} characters (currently ${trimmedJd.length}).`
      );
      return;
    }

    setPastedLoading(true);
    try {
      const res = await matchPastedJdApi({
        resumeId: selectedResume._id,
        jobDescription: trimmedJd,
        jobTitle: pastedTitle.trim() || undefined,
      });

      if (res?.success && res?.data) {
        setLastPastedResult(res.data);
        setActiveMatchModal(res.data);
        if (res.data.status === 'no-skills-found') {
          toast('No recognizable skills found in job description.', { icon: 'ℹ️' });
        } else {
          toast.success(`Calculated ${res.data.matchPercentage}% match!`);
        }
      }
    } catch (err) {
      setPastedError(err?.message || 'Failed to match job description. Please try again.');
    } finally {
      setPastedLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Page Header */}
        <div className="text-center max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-400 text-xs font-medium mb-3">
              <HiSparkles className="w-4 h-4" />
              <span>Deterministic AI Job Matcher</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-heading font-extrabold text-slate-100 tracking-tight">
              Job Matcher & Career Opportunities
            </h1>
            <p className="mt-3 text-slate-400 text-sm sm:text-base leading-relaxed">
              Match your saved resumes against verified openings in our catalogue or paste any external job description to discover exact skill alignments and gaps.
            </p>
          </motion.div>
        </div>

        {/* Resume Selection Card / Status Bar */}
        <div className="glass-card p-5 border border-white/10 rounded-2xl">
          {!user ? (
            /* Unauthenticated State */
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-primary-500/10 text-primary-400 flex-shrink-0">
                  <HiDocumentText className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-slate-200 text-sm sm:text-base">
                    Log In to Match Resumes
                  </h3>
                  <p className="text-xs text-slate-400">
                    Sign in to select your saved resumes and unlock deterministic skill matching.
                  </p>
                </div>
              </div>
              <Link to="/login" className="btn-primary text-xs !py-2.5 !px-5 whitespace-nowrap">
                Log In to Match
              </Link>
            </div>
          ) : resumesLoading ? (
            /* Loading State */
            <div className="animate-pulse flex items-center justify-between py-1">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-dark-300 rounded-xl" />
                <div className="space-y-2">
                  <div className="h-4 bg-dark-300 rounded w-48" />
                  <div className="h-3 bg-dark-300 rounded w-32" />
                </div>
              </div>
              <div className="h-9 bg-dark-300 rounded w-36" />
            </div>
          ) : resumesError ? (
            /* Error State with Retry */
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-red-500/10 text-red-400 flex-shrink-0">
                  <HiExclamationCircle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-slate-200 text-sm">
                    Failed to Load Saved Resumes
                  </h3>
                  <p className="text-xs text-red-400">{resumesError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={fetchResumes}
                className="btn-outline text-xs !py-2 !px-4 inline-flex items-center gap-1.5"
              >
                <HiRefresh className="w-3.5 h-3.5" />
                Retry
              </button>
            </div>
          ) : savedResumes.length === 0 ? (
            /* Empty State: No Resumes Found */
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400 flex-shrink-0">
                  <HiDocumentText className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-slate-200 text-sm sm:text-base">
                    No Saved Resumes Found
                  </h3>
                  <p className="text-xs text-slate-400">
                    A saved resume is required to calculate skill match scores. Create one in the Builder first.
                  </p>
                </div>
              </div>
              <Link
                to="/builder"
                className="btn-primary text-xs !py-2.5 !px-5 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <HiDocumentText className="w-4 h-4" />
                Create Resume in Builder
              </Link>
            </div>
          ) : (
            /* Active Resume Selector */
            <div className="space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {/* Selector Dropdown & Label */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 whitespace-nowrap">
                    <HiDocumentText className="text-primary-400 text-base" />
                    <span>Active Resume:</span>
                  </div>
                  <div className="flex-1 max-w-md">
                    <select
                      id="resume-select-dropdown"
                      value={selectedResumeId || ''}
                      onChange={(e) => setSelectedResumeId(e.target.value)}
                      className="glow-input py-2 px-3 text-xs sm:text-sm rounded-xl w-full bg-dark-200 text-slate-200 border-white/10"
                      aria-label="Select active resume for matching"
                    >
                      {savedResumes.map((resume) => (
                        <option key={resume._id} value={resume._id}>
                          {resume.title || 'Untitled Resume'} (
                          {resume.template || 'Modern'})
                          {resume.updatedAt
                            ? ` • ${new Date(resume.updatedAt).toLocaleDateString()}`
                            : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Main Mode Navigation Tabs */}
                <div className="flex items-center gap-2 self-start lg:self-auto" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'catalogue'}
                    onClick={() => setActiveTab('catalogue')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                      activeTab === 'catalogue'
                        ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                        : 'bg-dark-200 text-slate-400 hover:text-slate-200 hover:bg-dark-300'
                    }`}
                  >
                    <HiBriefcase className="w-4 h-4" />
                    <span>Job Catalogue</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'pasted-jd'}
                    onClick={() => setActiveTab('pasted-jd')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                      activeTab === 'pasted-jd'
                        ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                        : 'bg-dark-200 text-slate-400 hover:text-slate-200 hover:bg-dark-300'
                    }`}
                  >
                    <HiClipboardCopy className="w-4 h-4" />
                    <span>Match Custom JD</span>
                  </button>
                </div>
              </div>

              {/* Selected Resume Metadata & Skills Preview */}
              {selectedResume && (
                <div className="pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge-cyan badge capitalize text-[10px]">
                      Template: {selectedResume.template || 'Modern'}
                    </span>
                    {selectedResume.updatedAt && (
                      <span className="text-slate-500 text-[11px]">
                        Last updated {new Date(selectedResume.updatedAt).toLocaleDateString()}
                      </span>
                    )}
                    {Array.isArray(selectedResume.skills) && selectedResume.skills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 ml-1">
                        <span className="text-slate-500 text-[11px] mr-1">Skills:</span>
                        {selectedResume.skills
                          .filter(Boolean)
                          .slice(0, 5)
                          .map((s) => (
                            <span
                              key={s}
                              className="badge bg-dark-300 text-slate-300 text-[10px] px-1.5 py-0.5"
                            >
                              {s}
                            </span>
                          ))}
                        {selectedResume.skills.filter(Boolean).length > 5 && (
                          <span className="text-slate-500 text-[10px]">
                            +{selectedResume.skills.filter(Boolean).length - 5} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <Link
                    to={`/builder`}
                    className="text-primary-400 hover:underline inline-flex items-center gap-1 text-[11px]"
                  >
                    Manage Resumes
                    <HiExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>

        {/* View Mode: Pasted Job Description Matching */}
        {activeTab === 'pasted-jd' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="glass-card p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6"
          >
            <div>
              <h2 className="font-heading font-bold text-slate-100 text-xl flex items-center gap-2">
                <HiClipboardCopy className="text-primary-400" />
                Match Against Any Job Description
              </h2>
              <p className="text-sm text-slate-400 mt-1 leading-relaxed">
                Paste the full job requirements or posting text below. Our engine will extract required & preferred skills, analyze experience expectations, and calculate a deterministic match against your active resume.
              </p>
            </div>

            <form onSubmit={handleMatchPastedJd} className="space-y-4">
              {/* Optional Job Title */}
              <div>
                <label
                  htmlFor="pasted-job-title"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Job Title <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <input
                  id="pasted-job-title"
                  type="text"
                  value={pastedTitle}
                  onChange={(e) => setPastedTitle(e.target.value)}
                  placeholder="e.g. Senior Full Stack Engineer"
                  className="glow-input px-4 py-2.5 text-sm rounded-xl w-full"
                  disabled={pastedLoading}
                />
              </div>

              {/* Required Job Description Textarea */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="pasted-job-description"
                    className="block text-xs font-semibold text-slate-300"
                  >
                    Job Description <span className="text-red-400">*</span>
                  </label>
                  <span
                    className={`text-xs ${
                      pastedJd.trim().length > MAX_JD_LENGTH ||
                      (pastedJd.trim().length > 0 && pastedJd.trim().length < MIN_JD_LENGTH)
                        ? 'text-red-400 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {pastedJd.trim().length} / {MAX_JD_LENGTH} characters (min. {MIN_JD_LENGTH})
                  </span>
                </div>
                <textarea
                  id="pasted-job-description"
                  rows={8}
                  value={pastedJd}
                  onChange={(e) => {
                    setPastedJd(e.target.value);
                    setPastedValidation(null);
                  }}
                  placeholder="Paste the full job description, responsibilities, and qualifications here..."
                  className="glow-input p-4 text-sm rounded-xl w-full resize-y font-mono text-xs leading-relaxed"
                  disabled={pastedLoading}
                />
              </div>

              {/* Validation Warning Alert */}
              {pastedValidation && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
                  <HiExclamationCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{pastedValidation}</span>
                </div>
              )}

              {/* API Error Alert */}
              {pastedError && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <HiExclamationCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{pastedError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleMatchPastedJd}
                    className="text-primary-400 hover:underline font-semibold text-xs ml-2 whitespace-nowrap"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Submit & Reset Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={pastedLoading || !selectedResume}
                  className="btn-primary text-sm !py-2.5 !px-6 inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {pastedLoading ? (
                    <>
                      <HiRefresh className="w-4 h-4 animate-spin" />
                      <span>Extracting Skills & Matching...</span>
                    </>
                  ) : (
                    <>
                      <HiSparkles className="w-4 h-4" />
                      <span>Match Job Description</span>
                    </>
                  )}
                </button>

                {pastedJd && (
                  <button
                    type="button"
                    onClick={() => {
                      setPastedJd('');
                      setPastedTitle('');
                      setPastedValidation(null);
                      setPastedError(null);
                    }}
                    disabled={pastedLoading}
                    className="btn-outline text-xs !py-2.5 !px-4"
                  >
                    Clear Input
                  </button>
                )}

                {lastPastedResult && (
                  <button
                    type="button"
                    onClick={() => setActiveMatchModal(lastPastedResult)}
                    className="btn-secondary text-xs !py-2.5 !px-4 inline-flex items-center gap-1.5 text-cyan-300 ml-auto"
                  >
                    <HiSparkles className="w-3.5 h-3.5" />
                    <span>View Latest Match ({lastPastedResult.matchPercentage}%)</span>
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        )}

        {/* View Mode: Job Catalogue Listing */}
        {activeTab === 'catalogue' && (
          <div className="space-y-6">
            {/* Search and Filters */}
            <div className="space-y-4">
              <div className="relative max-w-2xl mx-auto">
                <label htmlFor="job-search-input" className="sr-only">
                  Search jobs by title, company, or skills
                </label>
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-500">
                  <HiSearch className="w-5 h-5" aria-hidden="true" />
                </div>
                <input
                  id="job-search-input"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by title, company, skills, or description..."
                  className="glow-input pl-11 pr-10 py-3 text-sm rounded-xl"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-500 hover:text-slate-300"
                    aria-label="Clear search input"
                  >
                    <HiX className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Category Tabs */}
              <div className="flex justify-center gap-2 flex-wrap" role="tablist" aria-label="Job categories">
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setActiveCategory(cat.id);
                        setPage(1);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                          : 'bg-dark-200 text-slate-400 hover:bg-dark-300 hover:text-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Active summary counts */}
              {!loading && !error && (
                <div className="flex items-center justify-between text-xs text-slate-500 max-w-7xl mx-auto px-1">
                  <span>
                    Showing {jobs.length} of {pagination.total} active {pagination.total === 1 ? 'position' : 'positions'}
                    {activeCategory !== 'all' ? ` in ${categories.find((c) => c.id === activeCategory)?.label}` : ''}
                    {debouncedSearch ? ` matching "${debouncedSearch}"` : ''}
                  </span>
                  {(debouncedSearch || activeCategory !== 'all') && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="text-primary-400 hover:underline inline-flex items-center gap-1"
                    >
                      <HiX className="w-3.5 h-3.5" />
                      Reset all filters
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Loading State: Skeleton Cards */}
            {loading && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="glass-card p-5 h-64 animate-pulse flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-dark-300 rounded-lg" />
                        <div className="flex-1 space-y-2">
                          <div className="h-4 bg-dark-300 rounded w-3/4" />
                          <div className="h-3 bg-dark-300 rounded w-1/2" />
                        </div>
                      </div>
                      <div className="h-3 bg-dark-300 rounded w-full mb-2" />
                      <div className="h-3 bg-dark-300 rounded w-5/6 mb-4" />
                      <div className="flex gap-2">
                        <div className="h-5 bg-dark-300 rounded w-16" />
                        <div className="h-5 bg-dark-300 rounded w-16" />
                        <div className="h-5 bg-dark-300 rounded w-16" />
                      </div>
                    </div>
                    <div className="flex gap-2 pt-3 border-t border-white/5">
                      <div className="h-8 bg-dark-300 rounded flex-1" />
                      <div className="h-8 bg-dark-300 rounded flex-1" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Error State with Retry Button */}
            {!loading && error && (
              <div className="glass-card p-10 max-w-xl mx-auto text-center space-y-4">
                <div className="inline-flex p-3 rounded-full bg-red-500/10 text-red-400">
                  <HiExclamationCircle className="w-8 h-8" aria-hidden="true" />
                </div>
                <h3 className="font-heading font-bold text-slate-200 text-lg">Unable to Load Jobs</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchJobs(page)}
                  className="btn-primary text-sm inline-flex items-center gap-2"
                >
                  <HiRefresh className="w-4 h-4" />
                  Try Again
                </button>
              </div>
            )}

            {/* Empty State: No Jobs Match */}
            {!loading && !error && jobs.length === 0 && (
              <div className="glass-card p-12 max-w-xl mx-auto text-center space-y-4">
                <div className="inline-flex p-4 rounded-full bg-dark-300 text-slate-400">
                  <HiBriefcase className="w-10 h-10" aria-hidden="true" />
                </div>
                <h3 className="font-heading font-bold text-slate-200 text-lg">No Matching Jobs Found</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {debouncedSearch || activeCategory !== 'all'
                    ? 'No active positions matched your specific search keywords or category filters.'
                    : 'The job catalogue is currently empty. Please check back soon for new openings.'}
                </p>
                {(debouncedSearch || activeCategory !== 'all') && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="btn-primary text-sm inline-flex items-center gap-2"
                  >
                    <HiX className="w-4 h-4" />
                    Clear Filters
                  </button>
                )}
              </div>
            )}

            {/* Real Job Catalogue Grid */}
            {!loading && !error && jobs.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {jobs.map((job, idx) => (
                  <JobCard
                    key={job._id || job.slug || idx}
                    job={job}
                    index={idx}
                    onViewDetails={setSelectedJob}
                    onMatch={handleMatchJob}
                    isMatching={matchingJobId === job._id}
                    matchResult={jobMatchResults[job._id] || null}
                    hasSelectedResume={Boolean(selectedResume)}
                  />
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {!loading && !error && pagination.pages > 1 && (
              <div className="flex items-center justify-center gap-4 mt-12 pt-6 border-t border-white/5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                  className="btn-outline text-xs !py-2 !px-4 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="text-xs text-slate-400">
                  Page <strong className="text-slate-200">{page}</strong> of{' '}
                  <strong className="text-slate-200">{pagination.pages}</strong>
                </span>
                <button
                  type="button"
                  disabled={page >= pagination.pages}
                  onClick={() => handlePageChange(page + 1)}
                  className="btn-outline text-xs !py-2 !px-4 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}

        {/* Modal: Job Details Modal */}
        <AnimatePresence>
          {selectedJob && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
              onClick={() => setSelectedJob(null)}
              role="dialog"
              aria-modal="true"
              aria-labelledby="job-modal-title"
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => e.stopPropagation()}
                className="glass-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 relative border border-white/10"
              >
                {/* Modal Close Button */}
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-white/5 transition-colors"
                  aria-label="Close job details dialog"
                >
                  <HiX className="w-5 h-5" />
                </button>

                {/* Modal Header */}
                <div className="flex items-start gap-4 pr-8">
                  <span className="text-4xl flex-shrink-0" aria-hidden="true">
                    {selectedJob.companyLogo || selectedJob.logo || '💼'}
                  </span>
                  <div>
                    <h2
                      id="job-modal-title"
                      className="font-heading font-bold text-xl sm:text-2xl text-slate-100"
                    >
                      {selectedJob.title}
                    </h2>
                    <p className="text-sm text-primary-400 font-medium mt-0.5">
                      {selectedJob.company}
                    </p>
                  </div>
                </div>

                {/* Modal Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-dark-200/60 border border-white/5 text-xs">
                  <div>
                    <span className="text-slate-500 block">Location</span>
                    <span className="text-slate-300 font-medium flex items-center gap-1 mt-0.5">
                      <HiLocationMarker className="text-slate-400" />
                      {selectedJob.location || 'Not Specified'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Employment Type</span>
                    <span className="text-slate-300 font-medium flex items-center gap-1 mt-0.5">
                      <HiBriefcase className="text-slate-400" />
                      {selectedJob.jobType || 'Full-time'}
                      {selectedJob.workMode ? ` (${selectedJob.workMode})` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Experience</span>
                    <span className="text-slate-300 font-medium capitalize mt-0.5 block">
                      {selectedJob.experience?.level || 'Mid'}
                      {typeof selectedJob.experience?.min === 'number'
                        ? ` • ${selectedJob.experience.min}+ yrs`
                        : ''}
                    </span>
                  </div>
                  {selectedJob.salary?.display && (
                    <div className="col-span-2 sm:col-span-3 pt-2 border-t border-white/5">
                      <span className="text-slate-500 block">Compensation</span>
                      <span className="text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                        <HiCurrencyDollar className="text-base" />
                        {selectedJob.salary.display}
                      </span>
                    </div>
                  )}
                </div>

                {/* Description */}
                {selectedJob.description && (
                  <div className="space-y-2">
                    <h3 className="font-heading font-semibold text-slate-200 text-sm">
                      Job Description
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                      {selectedJob.description}
                    </p>
                  </div>
                )}

                {/* Responsibilities */}
                {Array.isArray(selectedJob.responsibilities) &&
                  selectedJob.responsibilities.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-heading font-semibold text-slate-200 text-sm">
                        Key Responsibilities
                      </h3>
                      <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-slate-300">
                        {selectedJob.responsibilities.map((resp, i) => (
                          <li key={i} className="leading-relaxed">
                            {resp}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {/* Qualifications */}
                {Array.isArray(selectedJob.qualifications) &&
                  selectedJob.qualifications.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-heading font-semibold text-slate-200 text-sm">
                        Qualifications & Requirements
                      </h3>
                      <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-slate-300">
                        {selectedJob.qualifications.map((qual, i) => (
                          <li key={i} className="leading-relaxed">
                            {qual}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {/* Skills */}
                <div className="space-y-3">
                  {Array.isArray(selectedJob.requiredSkills) &&
                    selectedJob.requiredSkills.length > 0 && (
                      <div>
                        <h3 className="font-heading font-semibold text-slate-200 text-xs mb-2">
                          Required Skills
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedJob.requiredSkills.map((skill) => (
                            <span key={skill} className="badge-blue badge text-xs">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                  {Array.isArray(selectedJob.preferredSkills) &&
                    selectedJob.preferredSkills.length > 0 && (
                      <div>
                        <h3 className="font-heading font-semibold text-slate-200 text-xs mb-2">
                          Preferred Skills
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedJob.preferredSkills.map((skill) => (
                            <span key={skill} className="badge-cyan badge text-xs">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {/* Modal Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/5">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedJob;
                      setSelectedJob(null);
                      handleMatchJob(target);
                    }}
                    className="btn-primary text-xs !py-2.5 !px-4 inline-flex items-center gap-1.5"
                  >
                    <HiSparkles className="w-4 h-4" />
                    <span>Match with Active Resume</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedJob(null)}
                      className="btn-outline text-xs !py-2.5 !px-4"
                    >
                      Close
                    </button>

                    {isValidWebUrl(selectedJob.applicationUrl) ? (
                      <a
                        href={selectedJob.applicationUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary text-xs !py-2.5 !px-5 inline-flex items-center gap-1.5"
                      >
                        Apply Now
                        <HiExternalLink className="text-sm" aria-hidden="true" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="btn-outline opacity-40 cursor-not-allowed text-xs !py-2.5 !px-4 text-slate-500"
                      >
                        Apply N/A
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modal: Match Results Modal */}
        <AnimatePresence>
          {activeMatchModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md overflow-y-auto"
              onClick={() => setActiveMatchModal(null)}
              role="dialog"
              aria-modal="true"
              aria-labelledby="match-modal-title"
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => e.stopPropagation()}
                className="glass-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 relative border border-white/10"
              >
                {/* Modal Close Button */}
                <button
                  type="button"
                  onClick={() => setActiveMatchModal(null)}
                  className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-white/5 transition-colors"
                  aria-label="Close match results dialog"
                >
                  <HiX className="w-5 h-5" />
                </button>

                {/* Score Header */}
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 pb-5 border-b border-white/10">
                  {/* Big Circular Score */}
                  <div
                    className={`w-24 h-24 rounded-full flex flex-col items-center justify-center flex-shrink-0 border-4 shadow-xl ${
                      activeMatchModal.matchPercentage >= 75
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400 shadow-emerald-500/20'
                        : activeMatchModal.matchPercentage >= 50
                        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-400 shadow-cyan-500/20'
                        : 'border-amber-500 bg-amber-500/10 text-amber-400 shadow-amber-500/20'
                    }`}
                  >
                    <span className="text-2xl font-heading font-black">
                      {activeMatchModal.matchPercentage}%
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                      Match
                    </span>
                  </div>

                  <div className="text-center sm:text-left flex-1 min-w-0">
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-400 uppercase tracking-wider mb-1">
                      <HiSparkles /> Deterministic Match Analysis
                    </div>
                    <h2
                      id="match-modal-title"
                      className="font-heading font-bold text-xl sm:text-2xl text-slate-100 truncate"
                    >
                      {activeMatchModal.jobTitle}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {activeMatchModal.company
                        ? `Company: ${activeMatchModal.company} • `
                        : 'Custom Job Posting • '}
                      Matched against: <strong className="text-slate-300">{activeMatchModal.resumeTitle || 'Resume'}</strong>
                    </p>
                  </div>
                </div>

                {/* Edge Status Banners */}
                {activeMatchModal.status === 'no-skills-found' && (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-start gap-3">
                    <HiInformationCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-400" />
                    <div>
                      <strong className="block font-semibold">No recognizable skills detected</strong>
                      <span>
                        The job description does not contain standard technical skill keywords recognized by our taxonomy. Add specific skill requirements (e.g. Python, React, SQL) to evaluate match compatibility.
                      </span>
                    </div>
                  </div>
                )}

                {activeMatchModal.status === 'insufficient-job-skills' && (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-start gap-3">
                    <HiInformationCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-400" />
                    <div>
                      <strong className="block font-semibold">Insufficient Job Skills</strong>
                      <span>
                        This listing specifies fewer skills than required to compute a robust match percentage.
                      </span>
                    </div>
                  </div>
                )}

                {/* Score Breakdown Section */}
                {activeMatchModal.breakdown && (
                  <div className="space-y-3 p-4 rounded-xl bg-dark-200/60 border border-white/5">
                    <h3 className="font-heading font-semibold text-slate-200 text-xs tracking-wider uppercase">
                      Formula Breakdown
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {/* Required Skills Score */}
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300 font-medium">
                            Required Skills (75% weight)
                          </span>
                          <span className="text-slate-400 font-mono">
                            {activeMatchModal.breakdown.matchedRequiredCount} /{' '}
                            {activeMatchModal.breakdown.totalRequiredCount} matched
                          </span>
                        </div>
                        <div className="w-full bg-dark-300 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.round(
                                (activeMatchModal.breakdown.requiredScore || 0) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Preferred Skills Score */}
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300 font-medium">
                            Preferred Skills (25% weight)
                          </span>
                          <span className="text-slate-400 font-mono">
                            {activeMatchModal.breakdown.matchedPreferredCount} /{' '}
                            {activeMatchModal.breakdown.totalPreferredCount} matched
                          </span>
                        </div>
                        <div className="w-full bg-dark-300 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-cyan-500 h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.round(
                                (activeMatchModal.breakdown.preferredScore || 0) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Experience Compatibility Section */}
                {activeMatchModal.experienceCompatibility && (
                  <div className="p-4 rounded-xl bg-dark-200/60 border border-white/5 flex items-start gap-3">
                    <div
                      className={`p-2 rounded-lg flex-shrink-0 text-base ${
                        activeMatchModal.experienceCompatibility.status === 'match'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : activeMatchModal.experienceCompatibility.status === 'mismatch'
                          ? 'bg-amber-500/10 text-amber-400'
                          : 'bg-dark-300 text-slate-400'
                      }`}
                    >
                      <HiBriefcase />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-heading font-semibold text-slate-200 text-xs">
                          Experience Alignment
                        </h4>
                        <span
                          className={`badge text-[10px] capitalize ${
                            activeMatchModal.experienceCompatibility.status === 'match'
                              ? 'badge-emerald'
                              : activeMatchModal.experienceCompatibility.status === 'mismatch'
                              ? 'badge-amber'
                              : 'bg-dark-300 text-slate-400'
                          }`}
                        >
                          {activeMatchModal.experienceCompatibility.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {activeMatchModal.experienceCompatibility.message ||
                          `Candidate has ${activeMatchModal.experienceCompatibility.candidateYears || 0} years experience.`}
                      </p>
                    </div>
                  </div>
                )}

                {/* Skills Comparison Grid */}
                <div className="space-y-4">
                  {/* Required Skills: Matched vs Missing */}
                  <div className="space-y-2">
                    <h3 className="font-heading font-semibold text-slate-200 text-xs">
                      Required Skills Analysis
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {/* Matched Required */}
                      <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2">
                        <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                          <HiCheckCircle />
                          Matched Required (
                          {activeMatchModal.matchedRequiredSkills?.length || 0})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {activeMatchModal.matchedRequiredSkills?.length > 0 ? (
                            activeMatchModal.matchedRequiredSkills.map((s) => (
                              <span
                                key={s}
                                className="badge bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px]"
                              >
                                {s}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-500 italic">None matched</span>
                          )}
                        </div>
                      </div>

                      {/* Missing Required */}
                      <div className="p-3.5 rounded-xl bg-red-500/5 border border-red-500/20 space-y-2">
                        <span className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                          <HiExclamationCircle />
                          Missing Required (
                          {activeMatchModal.missingRequiredSkills?.length || 0})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {activeMatchModal.missingRequiredSkills?.length > 0 ? (
                            activeMatchModal.missingRequiredSkills.map((s) => (
                              <span
                                key={s}
                                className="badge bg-red-500/15 text-red-300 border border-red-500/30 text-[11px]"
                              >
                                {s}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-emerald-400 italic">
                              All required skills possessed!
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Preferred Skills: Matched vs Missing */}
                  {((activeMatchModal.matchedPreferredSkills &&
                    activeMatchModal.matchedPreferredSkills.length > 0) ||
                    (activeMatchModal.missingPreferredSkills &&
                      activeMatchModal.missingPreferredSkills.length > 0)) && (
                    <div className="space-y-2">
                      <h3 className="font-heading font-semibold text-slate-200 text-xs">
                        Preferred Skills Analysis
                      </h3>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {/* Matched Preferred */}
                        <div className="p-3.5 rounded-xl bg-cyan-500/5 border border-cyan-500/20 space-y-2">
                          <span className="text-xs font-semibold text-cyan-400 flex items-center gap-1.5">
                            <HiCheckCircle />
                            Matched Preferred (
                            {activeMatchModal.matchedPreferredSkills?.length || 0})
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {activeMatchModal.matchedPreferredSkills?.length > 0 ? (
                              activeMatchModal.matchedPreferredSkills.map((s) => (
                                <span
                                  key={s}
                                  className="badge bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[11px]"
                                >
                                  {s}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-500 italic">None matched</span>
                            )}
                          </div>
                        </div>

                        {/* Missing Preferred */}
                        <div className="p-3.5 rounded-xl bg-dark-200 border border-white/5 space-y-2">
                          <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                            <HiInformationCircle />
                            Missing Preferred (
                            {activeMatchModal.missingPreferredSkills?.length || 0})
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {activeMatchModal.missingPreferredSkills?.length > 0 ? (
                              activeMatchModal.missingPreferredSkills.map((s) => (
                                <span
                                  key={s}
                                  className="badge bg-dark-300 text-slate-400 text-[11px]"
                                >
                                  {s}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-500 italic">None</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Partial Skills Alignment */}
                  {Array.isArray(activeMatchModal.partialSkills) &&
                    activeMatchModal.partialSkills.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-dark-200/60 border border-white/5 space-y-2 text-xs">
                        <span className="font-semibold text-slate-300 block">
                          Partial Skill Overlaps
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {activeMatchModal.partialSkills.map((p, i) => (
                            <span
                              key={i}
                              className="badge bg-dark-300 text-slate-300 text-[11px]"
                            >
                              {p.resumeSkill} ~ {p.jobSkill} ({Math.round(p.ratio * 100)}%)
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {/* Honest Deterministic Disclaimer */}
                <div className="p-3 rounded-xl bg-dark-300/40 border border-white/5 text-[11px] text-slate-400 leading-relaxed">
                  * <strong>Disclaimer:</strong> This match score is computed deterministically using standard skill taxonomies and experience alignment. It provides guidance on resume positioning and does not guarantee interview shortlisting or employment offers.
                </div>

                {/* Modal Footer Actions */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/5">
                  {activeMatchModal.jobId && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetJob = jobs.find((j) => j._id === activeMatchModal.jobId);
                        setActiveMatchModal(null);
                        if (targetJob) {
                          setSelectedJob(targetJob);
                        }
                      }}
                      className="btn-outline text-xs !py-2.5 !px-4"
                    >
                      View Full Job Details
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveMatchModal(null)}
                    className="btn-primary text-xs !py-2.5 !px-6 ml-auto"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
