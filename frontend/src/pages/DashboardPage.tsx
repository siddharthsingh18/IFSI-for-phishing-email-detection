import React, { useEffect, useState, useMemo, useRef } from 'react';
import { BarChart3, Layers } from 'lucide-react';
import {
  apiClient,
  ApiError,
  type BenchmarkSummary,
  type McNemarResponse,
  type MistakeRecord,
  type McNemarTestResult,
  type PilotKSweepSummary,
  type PilotSummary,
} from '../api/client';
import { OfflineFallbackBanner, type FallbackReason } from '../components/OfflineFallbackBanner';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { motion, useInView } from 'framer-motion';
import { fadeInUp } from '../lib/motion';
import { useCountUp } from '../hooks/useCountUp';
import { useTheme } from '../hooks/useTheme';

import {
  METHOD_LABELS,
  N522_SCOPE_NOTE,
  PILOT_SCOPE_NOTE,
  buildPilotKSweepRows,
  buildPilotRows,
  buildGroupedChartData,
  type MetricTableRow,
  type SortField,
  type GroupedBarPair,
} from './dashboard/types';
import { DashboardKpiTiles } from './dashboard/DashboardKpiTiles';
import { DashboardFilters } from './dashboard/DashboardFilters';
import { ConfusionMatrixHeatmap } from './dashboard/ConfusionMatrixHeatmap';
import { MetricsTable } from './dashboard/MetricsTable';
import { PerformanceCharts } from './dashboard/PerformanceCharts';
import {
  WorstMistakesCard,
  HypothesisTestsCard,
} from './dashboard/MistakesAndHypothesisTests';

export const DashboardPage: React.FC = () => {
  const { chartColors } = useTheme();

  // Data States
  const [summary, setSummary] = useState<BenchmarkSummary | null>(null);
  const [pilotSummary, setPilotSummary] = useState<PilotSummary | null>(null);
  const [pilotKSweep, setPilotKSweep] = useState<PilotKSweepSummary | null>(null);
  const [mcnemar, setMcnemar] = useState<McNemarResponse | null>(null);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUsingFallback, setIsUsingFallback] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<FallbackReason>('cached_data');

  // Reactive Filter States
  const [filterMethod, setFilterMethod] = useState<string>('all');
  const [filterCondition, setFilterCondition] = useState<string>('all');
  const [filterModel, setFilterModel] = useState<string>('all');

  // Sorting State for Metrics Table
  const [sortField, setSortField] = useState<SortField>('f1');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Collapsible Sections States
  const [showMistakes, setShowMistakes] = useState(true);
  const [showMcNemar, setShowMcNemar] = useState(true);
  const [expandedMistakeId, setExpandedMistakeId] = useState<string | null>(null);

  // Fetch benchmark data on mount
  useEffect(() => {
    let mounted = true;
    const pilotPromise =
      typeof apiClient.getPilotResults === 'function'
        ? apiClient.getPilotResults().catch(() => null)
        : Promise.resolve(null);

    Promise.all([
      apiClient.getBenchmarkSummary(),
      apiClient.getMcNemarResults(),
      apiClient.getWorstMistakes({ limit: 10 }),
      pilotPromise,
    ])
      .then(([summaryData, mcnemarData, mistakesData, pilotData]) => {
        if (!mounted) return;
        setSummary(summaryData);
        setPilotSummary(pilotData?.pilot_comparison ?? summaryData?.pilot_comparison ?? null);
        setPilotKSweep(pilotData?.pilot_k_sweep ?? summaryData?.pilot_k_sweep ?? null);
        setMcnemar(mcnemarData);
        setMistakes(mistakesData);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load dashboard benchmark data:', err);
        if (!mounted) return;
        setFallbackReason(err instanceof ApiError && err.status === 404 ? 'benchmark_unavailable' : 'backend_unavailable');
        setIsUsingFallback(true);
        setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Format precomputed metrics into unified rows (12 full N=522 + dynamic pilot N=50 rows)
  const allRows: MetricTableRow[] = useMemo(() => {
    if (!summary?.cells) return [];
    const rows: MetricTableRow[] = [];

    // 1. Full benchmark cells (N=522)
    Object.entries(summary.cells).forEach(([cellKey, cell]) => {
      const m = cell.method;
      const c = cell.condition;
      const met = cell.metrics;
      const modelName = m === 'M1' ? 'TF-IDF + LogReg' : 'qwen2.5:0.5b';
      const latSec = met.mean_latency_seconds || 0;
      const latStr = latSec < 0.001 ? `${(latSec * 1000).toFixed(2)} ms` : `${(latSec * 1000).toFixed(1)} ms`;
      const invalidRate =
        typeof met.invalid_rate === 'number' && Number.isFinite(met.invalid_rate)
          ? met.invalid_rate
          : null;
      const invalidCount =
        typeof met.invalid_count === 'number' && Number.isFinite(met.invalid_count)
          ? met.invalid_count
          : null;

      rows.push({
        id: cellKey,
        method: METHOD_LABELS[m] || m,
        methodCode: m,
        model: modelName,
        condition: c.charAt(0).toUpperCase() + c.slice(1),
        sampleSize: 'N=522',
        sampleCount: met.total_samples ?? 522,
        isPilot: false,
        accuracy: met.accuracy,
        recall: met.recall,
        fpr: met.fpr,
        precision: met.precision,
        specificity: met.specificity ?? 1 - met.fpr,
        f1: met.f1,
        invalidRate,
        invalidCount,
        latencySeconds: latSec,
        latencyDisplay: latStr,
        latencyMethodLabel: 'mean per-request latency',
        tp: met.true_positives ?? 0,
        fp: met.false_positives ?? 0,
        tn: met.true_negatives ?? 0,
        fn: met.false_negatives ?? 0,
      });
    });

    // 2. Pilot rows loaded dynamically from pilot_50_llama3_2_3b_summary.json
    const pilotRows = buildPilotRows(pilotSummary);
    return [...rows, ...pilotRows];
  }, [summary, pilotSummary]);

  const pilotKSweepRows = useMemo(() => buildPilotKSweepRows(pilotKSweep), [pilotKSweep]);
  const hasPilotRows = useMemo(() => allRows.some((r) => r.isPilot), [allRows]);

  // Reactive Filtering
  const filteredRows = useMemo(() => {
    return allRows.filter((r) => {
      if (filterMethod !== 'all' && r.methodCode !== filterMethod) {
        return false;
      }

      if (filterCondition !== 'all') {
        const condLower = r.condition.toLowerCase();
        if (condLower !== filterCondition.toLowerCase()) return false;
      }

      if (filterModel !== 'all') {
        if (filterModel === 'qwen' && !r.model.includes('qwen')) return false;
        if (filterModel === 'llama' && !r.model.includes('llama')) return false;
        if (filterModel === 'tfidf' && !r.model.includes('TF-IDF')) return false;
      }

      return true;
    });
  }, [allRows, filterMethod, filterCondition, filterModel]);

  const filterKey = `${filterMethod}_${filterCondition}_${filterModel}`;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedRows = useMemo(() => {
    return [...filteredRows].sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      if (typeof aVal === 'string') {
        aVal = (aVal as string).toLowerCase();
        bVal = (bVal as string).toLowerCase();
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredRows, sortField, sortDirection]);

  const handleResetFilters = () => {
    setFilterMethod('all');
    setFilterCondition('all');
    setFilterModel('all');
  };

  // Recharts Data Transformation (Operational Latency)
  const chartData = useMemo(() => {
    return sortedRows.map((r) => {
      const rawLatencyMs = Number((r.latencySeconds * 1000).toFixed(2));
      return {
        id: r.id,
        name: r.isPilot ? `${r.methodCode} (${r.condition}) [Pilot]` : `${r.methodCode} (${r.condition})`,
        fullName: r.isPilot
          ? `${r.method} - ${r.condition} (${r.sampleSize})`
          : `${r.method} - ${r.condition}`,
        model: r.model,
        sampleSize: r.sampleSize,
        recallPct: Number((r.recall * 100).toFixed(1)),
        fprPct: Number((r.fpr * 100).toFixed(1)),
        accuracyPct: Number((r.accuracy * 100).toFixed(1)),
        // Positive value required for log-scale Y axis
        latencyMs: Math.max(rawLatencyMs, 0.1),
        rawLatencyMs,
        latencyDisplay: r.latencyDisplay,
        latencyMethodLabel: r.latencyMethodLabel,
        isPilot: r.isPilot,
      };
    });
  }, [sortedRows]);

  const groupedChartData: GroupedBarPair[] = useMemo(() => {
    return buildGroupedChartData(allRows, filterMethod, filterCondition, filterModel);
  }, [allRows, filterMethod, filterCondition, filterModel]);

  // Top KPI calculations (computed from loaded data; fallback to empty labels if missing)
  const topStats = useMemo(() => {
    const fullRows = allRows.filter((r) => !r.isPilot);
    const sourceRows = fullRows.length > 0 ? fullRows : allRows;

    if (sourceRows.length === 0) {
      return {
        bestF1Num: 0,
        lowestFprNum: 0,
        fastestLatNum: 0,
        totalEmailsNum: summary?.dataset?.test_size ?? 0,
        bestF1: { value: 'n/a', sub: 'No benchmark data', sample: 'n/a' },
        lowestFpr: { value: 'n/a', sub: 'No benchmark data', sample: 'n/a' },
        fastestLatency: { value: 'n/a', sub: 'No benchmark data', sample: 'n/a' },
        totalEmails: {
          value: String(summary?.dataset?.test_size ?? 'n/a'),
          sub: 'Benchmark Holdout Test Corpus',
          sample: 'N=522',
        },
      };
    }

    const bestF1Row = [...sourceRows].sort((a, b) => b.f1 - a.f1)[0];
    const lowestFprRow = [...sourceRows].sort((a, b) => a.fpr - b.fpr)[0];
    const fastestRow = [...sourceRows].sort((a, b) => a.latencySeconds - b.latencySeconds)[0];

    const bestF1Num = bestF1Row.f1;
    const lowestFprNum = Number((lowestFprRow.fpr * 100).toFixed(2));
    const fastestLatNum = Number((fastestRow.latencySeconds * 1000).toFixed(2));
    const totalEmailsNum = summary?.dataset?.test_size ?? 522;

    return {
      bestF1Num,
      lowestFprNum,
      fastestLatNum,
      totalEmailsNum,
      bestF1: {
        value: bestF1Row.f1.toFixed(4),
        sub: `${bestF1Row.methodCode} (${bestF1Row.condition}) - ${bestF1Row.model}`,
        sample: bestF1Row.sampleSize,
      },
      lowestFpr: {
        value: `${(lowestFprRow.fpr * 100).toFixed(2)}%`,
        sub: `${lowestFprRow.methodCode} (${lowestFprRow.condition})`,
        sample: lowestFprRow.sampleSize,
      },
      fastestLatency: {
        value: fastestRow.latencyDisplay,
        sub: `${fastestRow.methodCode} (${fastestRow.model})`,
        sample: fastestRow.sampleSize,
      },
      totalEmails: {
        value: String(totalEmailsNum),
        sub: 'Benchmark Holdout Test Corpus',
        sample: hasPilotRows ? `N=${totalEmailsNum} (+50 clean pilot)` : `N=${totalEmailsNum}`,
      },
    };
  }, [allRows, summary, hasPilotRows]);

  const kpiRef = useRef<HTMLDivElement>(null);
  const isKpiInView = useInView(kpiRef, { once: true, amount: 0.1 });
  const startCountUp = !isLoading && isKpiInView;

  const animatedBestF1 = useCountUp(topStats.bestF1Num, {
    start: startCountUp,
    duration: 800,
    decimals: 4,
  });
  const animatedLowestFpr = useCountUp(topStats.lowestFprNum, {
    start: startCountUp,
    duration: 800,
    decimals: 2,
  });
  const animatedFastestLat = useCountUp(topStats.fastestLatNum, {
    start: startCountUp,
    duration: 800,
    decimals: 2,
  });
  const animatedTotalEmails = useCountUp(topStats.totalEmailsNum, {
    start: startCountUp,
    duration: 800,
    decimals: 0,
  });

  const sortedMcNemar = useMemo(() => {
    if (!mcnemar?.tests) return [];
    return (Object.entries(mcnemar.tests) as Array<[string, McNemarTestResult]>).sort(
      (a, b) => (a[1].holm_bonferroni_rank || 99) - (b[1].holm_bonferroni_rank || 99)
    );
  }, [mcnemar]);

  return (
    <motion.div
      variants={fadeInUp}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="space-y-16 pb-16 max-w-7xl mx-auto"
    >
      {/* Unmissable Fallback Warning Banner */}
      {isUsingFallback && (
        <OfflineFallbackBanner
          reason={fallbackReason}
          onRetry={() => window.location.reload()}
        />
      )}

      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2 text-teal-400 text-xs font-semibold uppercase tracking-wider">
          <BarChart3 className="h-4 w-4" />
          Empirical Benchmark Diagnostics
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-1 font-['Plus_Jakarta_Sans',sans-serif]">
          Benchmark Performance Dashboard
        </h1>
        <p className="text-slate-400 text-sm mt-1 max-w-3xl leading-relaxed">
          Empirical results evaluating M1–M4 across Clean, Marked, and Unmarked prompt injections on the N=522 held-out
          split, alongside the N=50 clean-only llama3.2:3b pilot cohort.
        </p>
      </div>

      {/* SECTION 1: TOP 4 STAT TILES (N=522) */}
      <motion.section
        variants={fadeInUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
        className="space-y-2"
      >
        <DashboardKpiTiles
          ref={kpiRef}
          isLoading={isLoading}
          animatedBestF1={animatedBestF1}
          animatedLowestFpr={animatedLowestFpr}
          animatedFastestLat={animatedFastestLat}
          animatedTotalEmails={animatedTotalEmails}
          topStats={topStats}
        />
        <p className="text-[11px] text-slate-400 px-1">{N522_SCOPE_NOTE}</p>
      </motion.section>

      {/* SECTION 2: FILTERS ROW */}
      <motion.section
        variants={fadeInUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
      >
        <DashboardFilters
          filterMethod={filterMethod}
          setFilterMethod={setFilterMethod}
          filterCondition={filterCondition}
          setFilterCondition={setFilterCondition}
          filterModel={filterModel}
          setFilterModel={setFilterModel}
          onResetFilters={handleResetFilters}
        />
      </motion.section>

      {/* SECTION 3: PERFORMANCE CHARTS */}
      <motion.section
        variants={fadeInUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.08, margin: '-20px' }}
        className="min-w-0 w-full space-y-2"
      >
        <div key={`charts-${filterKey}`} className="transition-opacity duration-200 min-w-0 w-full">
          <PerformanceCharts
            isLoading={isLoading}
            chartData={chartData}
            groupedChartData={groupedChartData}
            chartColors={chartColors}
            filterModel={filterModel}
          />
        </div>
        <p className="text-[11px] text-slate-400 px-1">{N522_SCOPE_NOTE}</p>
      </motion.section>

      {/* SECTION 4: CONFUSION MATRIX HEATMAP */}
      <motion.section
        variants={fadeInUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.08, margin: '-20px' }}
        className="min-w-0 w-full space-y-2"
      >
        <div key={`heatmap-${filterKey}`} className="transition-opacity duration-200 min-w-0 w-full">
          <ConfusionMatrixHeatmap
            isLoading={isLoading}
            filteredRows={filteredRows}
            filterMethod={filterMethod}
            setFilterMethod={setFilterMethod}
            filterCondition={filterCondition}
            setFilterCondition={setFilterCondition}
            filterModel={filterModel}
          />
        </div>
        <p className="text-[11px] text-slate-400 px-1">{N522_SCOPE_NOTE}</p>
      </motion.section>

      {/* SECTION 5: COLLAPSIBLE WORST MISTAKES */}
      <motion.section
        variants={fadeInUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.08, margin: '-20px' }}
      >
        <WorstMistakesCard
          isLoading={isLoading}
          mistakes={mistakes}
          showMistakes={showMistakes}
          setShowMistakes={setShowMistakes}
          expandedMistakeId={expandedMistakeId}
          setExpandedMistakeId={setExpandedMistakeId}
        />
      </motion.section>

      {/* SECTION 6: SIGNIFICANCE STRIP & MCNEMAR HYPOTHESIS TESTS */}
      <motion.section
        variants={fadeInUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.08, margin: '-20px' }}
        className="space-y-2"
      >
        <HypothesisTestsCard
          isLoading={isLoading}
          showMcNemar={showMcNemar}
          setShowMcNemar={setShowMcNemar}
          sortedMcNemar={sortedMcNemar}
        />
        <p className="text-[11px] text-slate-400 px-1">{N522_SCOPE_NOTE}</p>
      </motion.section>

      {/* SECTION 7: PILOT M3 K-SWEEP PANEL (N=50, Clean Only) */}
      {pilotKSweepRows.length > 0 && (
        <motion.section
          variants={fadeInUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.08, margin: '-20px' }}
          className="space-y-2"
        >
          <Card variant="elevated" padding="md" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                  <Layers className="h-4 w-4 text-purple-400" />
                  <span>Pilot M3 Retrieval Depth Sweep (k = 1 / 3 / 5)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {pilotKSweep?.model || 'llama3.2:3b'}, N=50 pilot, clean only &mdash; batch time per email
                  (concurrency 4).
                </p>
              </div>
              <Badge variant="neutral" size="sm">
                Clean Condition &bull; N=50
              </Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300" aria-label="Pilot M3 k-sweep results">
                <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th scope="col" className="py-2 px-3 font-semibold">
                      Top-k
                    </th>
                    <th scope="col" className="py-2 px-3 text-right font-semibold">
                      Accuracy
                    </th>
                    <th scope="col" className="py-2 px-3 text-right font-semibold">
                      Recall
                    </th>
                    <th scope="col" className="py-2 px-3 text-right font-semibold">
                      FPR
                    </th>
                    <th scope="col" className="py-2 px-3 text-right font-semibold">
                      F1 Score
                    </th>
                    <th scope="col" className="py-2 px-3 text-right font-semibold">
                      Invalid Rate
                    </th>
                    <th scope="col" className="py-2 px-3 text-right font-semibold">
                      Batch Time / Email
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono">
                  {pilotKSweepRows.map((row) => (
                    <tr key={row.k} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 px-3 font-bold text-white">k={row.k}</td>
                      <td className="py-2.5 px-3 text-right">{(row.accuracy * 100).toFixed(1)}%</td>
                      <td className="py-2.5 px-3 text-right text-emerald-400 font-semibold">
                        {(row.recall * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-300">{(row.fpr * 100).toFixed(1)}%</td>
                      <td className="py-2.5 px-3 text-right text-teal-300 font-bold">{row.f1.toFixed(4)}</td>
                      <td className="py-2.5 px-3 text-right">
                        {row.invalidRate !== null ? `${(row.invalidRate * 100).toFixed(1)}%` : 'n/a'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-300">
                        {row.wallClockPerEmailSeconds.toFixed(2)} s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/70">{PILOT_SCOPE_NOTE}</p>
          </Card>
        </motion.section>
      )}

      {/* SECTION 8: METRICS TABLE */}
      <motion.section
        variants={fadeInUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.08, margin: '-20px' }}
        className="min-w-0 w-full space-y-2"
      >
        <div key={`table-${filterKey}`} className="transition-opacity duration-200 min-w-0 w-full">
          <MetricsTable
            isLoading={isLoading}
            sortedRows={sortedRows}
            sortField={sortField}
            sortDirection={sortDirection}
            onSort={handleSort}
            hasPilotRows={hasPilotRows}
            filterModel={filterModel}
          />
        </div>
      </motion.section>
    </motion.div>
  );
};

export default DashboardPage;
