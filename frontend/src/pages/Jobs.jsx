import { useState, useEffect, useCallback } from 'react';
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
} from 'react-icons/hi';
import JobCard from '../components/JobCard';
import { getJobsApi } from '../api/jobs.js';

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

  // Debounce search input by 350ms to prevent excessive API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Main data fetching function
  const fetchJobs = useCallback(async (targetPage = page) => {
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
      setError(err?.message || 'Failed to fetch job listings. Please check your backend connection.');
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [activeCategory, debouncedSearch, page]);

  // Reset page to 1 when search or category filter changes
  useEffect(() => {
    setPage(1);
  }, [activeCategory, debouncedSearch]);

  // Fetch jobs whenever category, debounced search, or page changes
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    const params = {
      page,
      limit: 10,
    };

    if (activeCategory && activeCategory !== 'all') {
      params.category = activeCategory;
    }

    if (debouncedSearch) {
      params.search = debouncedSearch;
    }

    getJobsApi(params)
      .then((res) => {
        if (!isMounted) return;
        if (res?.success && Array.isArray(res?.data?.jobs)) {
          setJobs(res.data.jobs);
          if (res.data.pagination) {
            setPagination(res.data.pagination);
          }
        } else {
          setJobs([]);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(err?.message || 'Failed to fetch job listings. Please check your backend connection.');
        setJobs([]);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activeCategory, debouncedSearch, page]);

  // Handle keyboard Escape to close modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && selectedJob) {
        setSelectedJob(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedJob]);

  // Clear all active search and filter criteria
  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setActiveCategory('all');
    setPage(1);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.pages) return;
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="px-4 py-8"
    >
      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-heading font-black mb-3">
            Job <span className="gradient-text">Catalogue & Matching</span>
          </h1>
          <p className="text-slate-400 max-w-2xl mx-auto text-sm sm:text-base">
            Explore active career opportunities across modern technology domains, verified against live industry postings
          </p>
        </div>

        {/* Search Bar & Category Filters */}
        <div className="space-y-4 mb-8">
          {/* Search Input */}
          <div className="max-w-2xl mx-auto relative">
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
              Page <span className="text-slate-200 font-semibold">{page}</span> of{' '}
              <span className="text-slate-200 font-semibold">{pagination.pages}</span>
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

      {/* Accessible Job Details Modal */}
      <AnimatePresence>
        {selectedJob && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setSelectedJob(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="job-detail-modal-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 rounded-2xl border border-white/10 shadow-2xl relative space-y-6"
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-dark-300 transition-colors"
                aria-label="Close details modal"
              >
                <HiX className="w-5 h-5" />
              </button>

              {/* Modal Header */}
              <div className="flex items-start gap-4 pr-10">
                <span className="text-4xl flex-shrink-0" aria-hidden="true">
                  {selectedJob.companyLogo || selectedJob.logo || '💼'}
                </span>
                <div>
                  <h2
                    id="job-detail-modal-title"
                    className="text-xl sm:text-2xl font-heading font-bold text-slate-100 leading-snug"
                  >
                    {selectedJob.title}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-400">{selectedJob.company}</p>
                </div>
              </div>

              {/* Badges / Meta row */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {selectedJob.category && (
                  <span className="badge-cyan badge capitalize">{selectedJob.category}</span>
                )}
                <span className="badge bg-dark-300 text-slate-300">
                  <HiBriefcase className="mr-1" />
                  {selectedJob.jobType || 'Full-time'}
                </span>
                {selectedJob.workMode && (
                  <span className="badge bg-dark-300 text-slate-300">{selectedJob.workMode}</span>
                )}
                {selectedJob.experience?.level && (
                  <span className="badge bg-dark-300 text-slate-300 capitalize">
                    {selectedJob.experience.level}
                    {selectedJob.experience.min ? ` (${selectedJob.experience.min}+ yrs)` : ''}
                  </span>
                )}
                <span className="badge bg-dark-300 text-slate-300">
                  <HiLocationMarker className="mr-1" />
                  {selectedJob.location || 'Remote'}
                </span>
                {selectedJob.salary?.display && (
                  <span className="badge bg-emerald-500/20 text-emerald-400">
                    <HiCurrencyDollar className="mr-1" />
                    {selectedJob.salary.display}
                  </span>
                )}
              </div>

              {/* Description */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  About the Role
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {selectedJob.description}
                </p>
              </div>

              {/* Responsibilities */}
              {Array.isArray(selectedJob.responsibilities) && selectedJob.responsibilities.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Key Responsibilities
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-300">
                    {selectedJob.responsibilities.map((resp, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-primary-400 mt-1 flex-shrink-0">•</span>
                        <span>{resp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Qualifications */}
              {Array.isArray(selectedJob.qualifications) && selectedJob.qualifications.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Qualifications & Requirements
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-300">
                    {selectedJob.qualifications.map((qual, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <HiCheckCircle className="text-emerald-400 w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>{qual}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Required Skills */}
              {Array.isArray(selectedJob.requiredSkills) && selectedJob.requiredSkills.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Required Technical Skills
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

              {/* Preferred Skills */}
              {Array.isArray(selectedJob.preferredSkills) && selectedJob.preferredSkills.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Preferred / Bonus Skills
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedJob.preferredSkills.map((skill) => (
                      <span key={skill} className="badge bg-dark-300 text-slate-300 text-xs">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="btn-outline text-xs !py-2.5 !px-5"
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
                    Apply on Company Site
                    <HiExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <span className="text-xs text-slate-500 italic bg-dark-300 px-3 py-2 rounded-lg">
                    External application link unavailable
                  </span>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
