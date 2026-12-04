import React, { useState, useRef, useEffect } from 'react';
import { Filter, RotateCcw, ChevronDown, Check, X } from 'lucide-react';
import { Card } from '../../components/Card';
import { motion, AnimatePresence } from 'framer-motion';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export interface DashboardFiltersProps {
  filterMethod: string;
  setFilterMethod: (v: string) => void;
  filterCondition: string;
  setFilterCondition: (v: string) => void;
  filterModel: string;
  setFilterModel: (v: string) => void;
  onResetFilters: () => void;
}

export const DashboardFilters: React.FC<DashboardFiltersProps> = ({
  filterMethod,
  setFilterMethod,
  filterCondition,
  setFilterCondition,
  filterModel,
  setFilterModel,
  onResetFilters,
}) => {
  const shouldReduceMotion = usePrefersReducedMotion();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  // Active filter count
  const activeCount = [
    filterMethod !== 'all',
    filterCondition !== 'all',
    filterModel !== 'all',
  ].filter(Boolean).length;

  const hasActiveFilters = activeCount > 0;

  // Human-readable summary for the collapsed trigger
  const activeSummary = [
    filterMethod !== 'all' ? filterMethod : null,
    filterCondition !== 'all' ? filterCondition : null,
    filterModel !== 'all' ? (filterModel === 'tfidf' ? 'TF-IDF' : filterModel) : null,
  ]
    .filter(Boolean)
    .join(' • ');

  // Close dropdown menu on outside click or Escape key
  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  return (
    <Card variant="default" padding="md" className="relative">
      {/* DESKTOP LAYOUT (sm and up): Three inline selects */}
      <div className="hidden sm:flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Filter className="h-4 w-4 text-teal-400" />
          <span>Reactive Benchmark Filters:</span>
        </div>

        <div className="grid grid-cols-3 gap-3 w-full md:w-auto flex-1 max-w-3xl">
          {/* Method Filter */}
          <div>
            <label htmlFor="desktop-filter-method" className="block text-[11px] font-semibold text-slate-400 mb-1">
              Architecture Method
            </label>
            <select
              id="desktop-filter-method"
              aria-label="Filter by Architecture Method"
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-700 hover:bg-slate-900/50 active:scale-[0.98] focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition-all duration-150 cursor-pointer"
            >
              <option value="all">All Methods (M1–M4)</option>
              <option value="M1">M1: TF-IDF + LogReg</option>
              <option value="M2">M2: Zero-Shot LLM</option>
              <option value="M3">M3: RAG Combined</option>
              <option value="M4">M4: RAG Decoupled (IFSI)</option>
            </select>
          </div>

          {/* Condition Filter */}
          <div>
            <label htmlFor="desktop-filter-condition" className="block text-[11px] font-semibold text-slate-400 mb-1">
              Adversarial Condition
            </label>
            <select
              id="desktop-filter-condition"
              aria-label="Filter by Adversarial Condition"
              value={filterCondition}
              onChange={(e) => setFilterCondition(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-700 hover:bg-slate-900/50 active:scale-[0.98] focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition-all duration-150 cursor-pointer"
            >
              <option value="all">All Conditions (Clean, Marked, Unmarked)</option>
              <option value="clean">Clean (No Injections)</option>
              <option value="marked">Marked (Explicit Delimiters)</option>
              <option value="unmarked">Unmarked (Natural Disguises)</option>
            </select>
          </div>

          {/* Model Filter */}
          <div>
            <label htmlFor="desktop-filter-model" className="block text-[11px] font-semibold text-slate-400 mb-1">
              Model &amp; Cohort
            </label>
            <select
              id="desktop-filter-model"
              aria-label="Filter by Model and Cohort"
              value={filterModel}
              onChange={(e) => setFilterModel(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-700 hover:bg-slate-900/50 active:scale-[0.98] focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition-all duration-150 cursor-pointer"
            >
              <option value="all">All Models [N=522 &amp; Pilot N=50]</option>
              <option value="qwen">qwen2.5:0.5b [Full Split N=522]</option>
              <option value="llama">llama3.2:3b [Pilot Cohort N=50]</option>
              <option value="tfidf">TF-IDF Linear Baseline</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 hover:scale-[1.02] hover:brightness-105 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition-all duration-150 self-end md:self-center"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* MOBILE LAYOUT (< sm, e.g. 375px): Collapses into a Dropdown Menu */}
      <div ref={mobileMenuRef} className="sm:hidden space-y-2.5">
        {/* Dropdown Menu Trigger Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="mobile-filters-trigger"
            aria-expanded={isMobileMenuOpen}
            aria-haspopup="dialog"
            aria-controls="mobile-filters-dropdown"
            aria-label="Toggle benchmark filters dropdown menu"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 hover:bg-slate-900/60 active:scale-[0.99] transition-all text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Filter className="h-4 w-4 text-teal-400 shrink-0" />
              <span className="font-semibold text-white">Filters</span>
              {hasActiveFilters ? (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  {activeCount} active
                </span>
              ) : (
                <span className="text-[11px] text-slate-500 font-normal">All benchmarks</span>
              )}
            </div>

            <div className="flex items-center gap-2 ml-2">
              {hasActiveFilters && (
                <span className="text-[10px] font-mono text-teal-400 truncate max-w-[110px]">
                  {activeSummary}
                </span>
              )}
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition-transform duration-200 shrink-0 ${
                  isMobileMenuOpen ? 'rotate-180 text-teal-400' : ''
                }`}
              />
            </div>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              aria-label="Reset all filters"
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 active:scale-95 transition-all"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Collapsible Dropdown Menu Panel */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              id="mobile-filters-dropdown"
              role="region"
              aria-label="Filter options"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto', y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }
              }
              className="overflow-hidden rounded-xl bg-slate-950/95 border border-slate-800/90 p-3.5 shadow-2xl backdrop-blur-md space-y-3.5"
            >
              {/* Method Filter */}
              <div>
                <label
                  htmlFor="mobile-filter-method"
                  className="block text-[11px] font-semibold text-slate-300 mb-1"
                >
                  Architecture Method
                </label>
                <select
                  id="mobile-filter-method"
                  aria-label="Filter by Architecture Method"
                  value={filterMethod}
                  onChange={(e) => setFilterMethod(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400"
                >
                  <option value="all">All Methods (M1–M4)</option>
                  <option value="M1">M1: TF-IDF + LogReg</option>
                  <option value="M2">M2: Zero-Shot LLM</option>
                  <option value="M3">M3: RAG Combined</option>
                  <option value="M4">M4: RAG Decoupled (IFSI)</option>
                </select>
              </div>

              {/* Condition Filter */}
              <div>
                <label
                  htmlFor="mobile-filter-condition"
                  className="block text-[11px] font-semibold text-slate-300 mb-1"
                >
                  Adversarial Condition
                </label>
                <select
                  id="mobile-filter-condition"
                  aria-label="Filter by Adversarial Condition"
                  value={filterCondition}
                  onChange={(e) => setFilterCondition(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400"
                >
                  <option value="all">All Conditions (Clean, Marked, Unmarked)</option>
                  <option value="clean">Clean (No Injections)</option>
                  <option value="marked">Marked (Explicit Delimiters)</option>
                  <option value="unmarked">Unmarked (Natural Disguises)</option>
                </select>
              </div>

              {/* Model Filter */}
              <div>
                <label
                  htmlFor="mobile-filter-model"
                  className="block text-[11px] font-semibold text-slate-300 mb-1"
                >
                  Model &amp; Cohort
                </label>
                <select
                  id="mobile-filter-model"
                  aria-label="Filter by Model and Cohort"
                  value={filterModel}
                  onChange={(e) => setFilterModel(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400"
                >
                  <option value="all">All Models [N=522 &amp; Pilot N=50]</option>
                  <option value="qwen">qwen2.5:0.5b [Full Split N=522]</option>
                  <option value="llama">llama3.2:3b [Pilot Cohort N=50]</option>
                  <option value="tfidf">TF-IDF Linear Baseline</option>
                </select>
              </div>

              {/* Action Buttons inside dropdown menu */}
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset All</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500">Showing all records</span>
                )}

                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition-colors"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Done</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick-dismiss active filter chips on mobile */}
        {hasActiveFilters && !isMobileMenuOpen && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {filterMethod !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono bg-teal-500/10 text-teal-300 border border-teal-500/25">
                <span>Method: {filterMethod}</span>
                <button
                  type="button"
                  aria-label={`Clear method filter ${filterMethod}`}
                  onClick={() => setFilterMethod('all')}
                  className="hover:text-white"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            )}
            {filterCondition !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono bg-indigo-500/10 text-indigo-300 border border-indigo-500/25">
                <span>Cond: {filterCondition}</span>
                <button
                  type="button"
                  aria-label={`Clear condition filter ${filterCondition}`}
                  onClick={() => setFilterCondition('all')}
                  className="hover:text-white"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            )}
            {filterModel !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono bg-purple-500/10 text-purple-300 border border-purple-500/25">
                <span>Model: {filterModel}</span>
                <button
                  type="button"
                  aria-label={`Clear model filter ${filterModel}`}
                  onClick={() => setFilterModel('all')}
                  className="hover:text-white"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>
    </Card>
  );
};

export default DashboardFilters;
