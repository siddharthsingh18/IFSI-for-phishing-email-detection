import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Download,
  Image as ImageIcon,
  Check,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Grid2X2,
  Activity,
  Crosshair,
  Radar as RadarIcon,
  Sparkles,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceDot,
  Cell,
} from 'recharts';
import { Badge } from '../../components/Badge';
import { Skeleton, SkeletonChart } from '../../components/Skeleton';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import type { BenchmarkSummary } from '../../api/client';
import type { ChartThemeColors } from '../../hooks/useTheme';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  BENCHMARK_FOOTNOTE,
  CONDITION_CODES,
  METRIC_DEFINITIONS,
  METHOD_CODES,
  METHOD_NAMES,
  computeAttackImpactRows,
  computeHeroKpis,
  computeRadarData,
  computeTradeoffScatterData,
  formatDeltaPts,
  formatPctValue,
  formatSignedPct,
  generateKeyTakeaways,
  getCellMetrics,
  getMetricRatio,
  toPct,
  type ChartGroupRow,
  type ConditionCode,
  type ImpactTableRow,
  type MethodCode,
  type MetricKey,
} from './types';

// =========================================================================
// SVG -> PNG CLIPBOARD EXPORT HELPER
// =========================================================================

async function exportSvgContainerToPng(
  container: HTMLElement | null,
  filename: string
): Promise<'copied' | 'downloaded' | 'unsupported'> {
  if (!container) return 'unsupported';
  const svgEl = container.querySelector('svg');
  if (!svgEl) return 'unsupported';

  const rect = svgEl.getBoundingClientRect();
  const width = Math.max(Math.round(rect.width), 600);
  const height = Math.max(Math.round(rect.height), 300);

  const cloned = svgEl.cloneNode(true) as SVGSVGElement;
  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  cloned.setAttribute('width', String(width));
  cloned.setAttribute('height', String(height));

  const svgString = new XMLSerializer().serializeToString(cloned);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to render SVG image'));
      img.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'unsupported';

    ctx.scale(2, 2);
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) return 'unsupported';

    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      return 'copied';
    }

    const dlUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(dlUrl);
    return 'downloaded';
  } catch {
    return 'unsupported';
  } finally {
    URL.revokeObjectURL(url);
  }
}

const CopyChartPngButton: React.FC<{
  targetRef: React.RefObject<HTMLDivElement | null>;
  filename: string;
  label?: string;
}> = ({ targetRef, filename, label = 'Copy PNG' }) => {
  const [status, setStatus] = useState<'idle' | 'copied' | 'downloaded' | 'error'>('idle');

  const handleClick = async () => {
    const res = await exportSvgContainerToPng(targetRef.current, filename);
    setStatus(res === 'unsupported' ? 'error' : res);
    setTimeout(() => setStatus('idle'), 2000);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`Copy or download ${filename} as PNG`}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-700/80 bg-slate-950/70 hover:bg-slate-800 text-[11px] font-medium text-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer shrink-0"
    >
      {status === 'copied' || status === 'downloaded' ? (
        <>
          <Check className="h-3 w-3 text-emerald-400" />
          <span className="text-emerald-400">{status === 'copied' ? 'PNG Copied' : 'PNG Saved'}</span>
        </>
      ) : (
        <>
          <ImageIcon className="h-3 w-3 text-slate-400" />
          <span>{status === 'error' ? 'Unavailable' : label}</span>
        </>
      )}
    </button>
  );
};

const StatsFootnote: React.FC = () => (
  <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/60">{BENCHMARK_FOOTNOTE}</p>
);

// =========================================================================
// CUSTOM GROUPED TOOLTIP & DYNAMIC BAR ANNOTATIONS FOR RECHARTS
// =========================================================================

interface CustomGroupedTooltipProps {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string; payload?: ChartGroupRow }>;
  label?: string;
  metricType?: 'recall' | 'fpr';
}

const CustomGroupedTooltip: React.FC<CustomGroupedTooltipProps> = ({
  active,
  payload,
  label,
  metricType = 'recall',
}) => {
  if (active && payload && payload.length && payload[0]?.payload) {
    const dataItem = payload[0].payload;
    const isRecall = metricType === 'recall';
    const delta = isRecall ? dataItem.deltaRecall : dataItem.deltaFpr;

    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 p-3.5 elevation-modal backdrop-blur-md text-xs space-y-2 min-w-[220px]">
        <div className="border-b border-slate-800 pb-1.5">
          <p className="font-bold text-white text-xs">{dataItem.fullName || label}</p>
          <p className="text-[10px] text-teal-400 font-mono">Held-Out Benchmark</p>
        </div>

        <div className="space-y-1">
          {payload.map((entry, index) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <span style={{ color: entry.color }} className="font-medium text-[11px]">
                {entry.name}:
              </span>
              <span className="font-mono text-white font-bold">
                {typeof entry.value === 'number' ? `${entry.value.toFixed(1)}%` : 'n/a'}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-800 pt-1.5 flex items-center justify-between text-[11px]">
          <span className="text-slate-400">Unmarked &minus; Marked:</span>
          <span
            className={`font-mono font-bold ${
              delta === null
                ? 'text-slate-400'
                : isRecall
                ? delta >= 0
                  ? 'text-teal-400'
                  : 'text-rose-400'
                : delta <= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {formatDeltaPts(delta)}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

interface ChartAnnotationProps {
  x?: string | number;
  y?: string | number;
  width?: string | number;
  payload?: ChartGroupRow;
  metric: 'recall' | 'fpr';
  dataKey: string;
}

const ChartAnnotation: React.FC<ChartAnnotationProps> = ({ x = 0, y = 0, width = 0, payload, metric, dataKey }) => {
  const xPosition = Number(x);
  const yPosition = Number(y);
  const barWidth = Number(width);
  if (!payload || (dataKey !== 'unmarkedRecall' && dataKey !== 'unmarkedFpr')) return null;

  let annotation: { label: string; color: string } | null = null;

  if (metric === 'recall' && payload.methodCode === 'M3' && payload.deltaUnmarkedRecall !== null) {
    annotation = {
      label: `${formatDeltaPts(payload.deltaUnmarkedRecall)} vs clean`,
      color: '#fb7185',
    };
  } else if (metric === 'recall' && payload.methodCode === 'M4' && payload.unmarkedRecall !== null) {
    annotation = {
      label: `${payload.unmarkedRecall.toFixed(1)}% retained`,
      color: '#2dd4bf',
    };
  } else if (metric === 'fpr' && payload.methodCode === 'M4' && payload.unmarkedFpr !== null) {
    annotation = {
      label: `${payload.unmarkedFpr.toFixed(1)}% false alarm`,
      color: '#fbbf24',
    };
  }

  if (!annotation) return null;
  const pillWidth = Math.max(96, annotation.label.length * 5.8 + 12);

  return (
    <g pointerEvents="none">
      <rect
        x={xPosition + barWidth / 2 - pillWidth / 2}
        y={Math.max(4, yPosition - 24)}
        width={pillWidth}
        height={17}
        rx={4}
        fill="#0f172a"
        stroke={annotation.color}
        strokeOpacity={0.65}
      />
      <text
        x={xPosition + barWidth / 2}
        y={Math.max(15, yPosition - 12)}
        textAnchor="middle"
        fill={annotation.color}
        fontSize={8.5}
        fontWeight={700}
        fontFamily="ui-monospace, monospace"
      >
        {annotation.label}
      </text>
    </g>
  );
};

interface AnnotatedBarProps extends ChartAnnotationProps {
  height?: string | number;
  fill?: string;
}

const AnnotatedBar: React.FC<AnnotatedBarProps> = ({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  fill,
  payload,
  metric,
  dataKey,
}) => {
  const xPosition = Number(x);
  const yPosition = Number(y);
  const barWidth = Number(width);
  const barHeight = Number(height);

  return (
    <g>
      <rect x={xPosition} y={yPosition} width={barWidth} height={barHeight} fill={fill} rx={4} ry={4} />
      <ChartAnnotation
        x={xPosition}
        y={yPosition}
        width={barWidth}
        payload={payload}
        metric={metric}
        dataKey={dataKey}
      />
    </g>
  );
};

// =========================================================================
// MAIN COMPARISON RESULTS COMPONENT
// =========================================================================

export interface ComparisonResultsProps {
  chartData: ChartGroupRow[];
  loadingSummary: boolean;
  summaryError: string | null;
  onRetrySummary?: () => void;
  summary?: BenchmarkSummary | null;
  chartColors: ChartThemeColors;
}

type ImpactSortField = 'methodName' | 'clean' | 'marked' | 'unmarked' | 'deltaMarkedPts' | 'deltaUnmarkedPts' | 'relativeChangePct';

const METHOD_SCATTER_COLORS: Record<MethodCode, string> = {
  M1: '#22d3ee',
  M2: '#a855f7',
  M3: '#f43f5e',
  M4: '#14b8a6',
};

export const ComparisonResults: React.FC<ComparisonResultsProps> = ({
  chartData,
  loadingSummary,
  summaryError,
  onRetrySummary,
  summary,
  chartColors,
}) => {
  const shouldReduceMotion = usePrefersReducedMotion();
  const chartRef = useRef<HTMLDivElement>(null);
  const isChartInView = useInView(chartRef, { once: true, amount: 0.15 });

  // Interactive toggles for enriched analytics
  const [heatmapMetric, setHeatmapMetric] = useState<MetricKey>('recall');
  const [deltaMetric, setDeltaMetric] = useState<'recall' | 'fpr'>('recall');
  const [tableMetric, setTableMetric] = useState<MetricKey>('recall');
  const [radarCondition, setRadarCondition] = useState<ConditionCode>('unmarked');

  // Sort state for Attack Impact Table
  const [sortField, setSortField] = useState<ImpactSortField>('deltaUnmarkedPts');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Refs for PNG chart exports
  const recallChartRef = useRef<HTMLDivElement>(null);
  const fprChartRef = useRef<HTMLDivElement>(null);
  const deltaChartRef = useRef<HTMLDivElement>(null);
  const reliabilityChartRef = useRef<HTMLDivElement>(null);
  const radarChartRef = useRef<HTMLDivElement>(null);
  const scatterChartRef = useRef<HTMLDivElement>(null);

  // Derived analytics strictly from summary JSON
  const kpis = useMemo(() => computeHeroKpis(summary), [summary]);
  const keyTakeaways = useMemo(() => generateKeyTakeaways(summary), [summary]);
  const impactRows = useMemo(() => computeAttackImpactRows(summary, tableMetric), [summary, tableMetric]);
  const scatterData = useMemo(() => computeTradeoffScatterData(summary), [summary]);
  const radarData = useMemo(() => computeRadarData(summary, radarCondition), [summary, radarCondition]);

  const sortedImpactRows = useMemo(() => {
    const copy = [...impactRows];
    copy.sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (aVal === null && bVal === null) return 0;
      if (aVal === null) return 1;
      if (bVal === null) return -1;
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      const numA = Number(aVal);
      const numB = Number(bVal);
      return sortDir === 'asc' ? numA - numB : numB - numA;
    });
    return copy;
  }, [impactRows, sortField, sortDir]);

  const handleSort = (field: ImpactSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const handleExportCsv = () => {
    const metricLabel = METRIC_DEFINITIONS[tableMetric].shortLabel;
    const headers = [
      'Method',
      `Clean ${metricLabel} (%)`,
      `Marked ${metricLabel} (%)`,
      `Unmarked ${metricLabel} (%)`,
      'Delta Marked vs Clean (pts)',
      'Delta Unmarked vs Clean (pts)',
      'Relative Change Unmarked (%)',
    ];
    const lines = sortedImpactRows.map((row) =>
      [
        `"${row.methodName}"`,
        row.clean ?? 'n/a',
        row.marked ?? 'n/a',
        row.unmarked ?? 'n/a',
        row.deltaMarkedPts ?? 'n/a',
        row.deltaUnmarkedPts ?? 'n/a',
        row.relativeChangePct ?? 'n/a',
      ].join(',')
    );
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ifsi_attack_impact_${tableMetric}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderSortIcon = (field: ImpactSortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-teal-400" />
    ) : (
      <ArrowDown className="h-3 w-3 text-teal-400" />
    );
  };

  const hasCells = Boolean(summary?.cells && Object.keys(summary.cells).length > 0);

  // Compute heatmap cell color intensity cleanly without relying on color alone
  const getHeatmapCellStyle = (pct: number | null, higherIsBetter: boolean): string => {
    if (pct === null) {
      return 'border-slate-800 bg-slate-950/60 text-slate-400';
    }
    const score = higherIsBetter ? pct : 100 - pct;
    if (score >= 85) {
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    }
    if (score >= 55) {
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    }
    return 'border-rose-500/40 bg-rose-500/15 text-rose-300';
  };

  return (
    <section id="benchmark-charts-section" className="space-y-6 scroll-mt-32">
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-teal-400 text-xs font-semibold uppercase tracking-wider">
          <BarChart3 className="h-4 w-4" />
          <span>Empirical Benchmark ({kpis.testSize !== null ? `N=${kpis.testSize}` : 'Held-Out Set'})</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-1 font-['Plus_Jakarta_Sans',sans-serif]">
          Clean, Marked &amp; Unmarked Resilience Across Architectures
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          All statistics computed directly from <code className="font-mono text-teal-400">GET /results/summary</code>{' '}
          comparing M1–M4 across clean baseline, delimiter-marked, and unmarked camouflage conditions.
        </p>
      </div>

      <div className="relative">
        <AnimatePresence mode="popLayout" initial={false}>
          {loadingSummary ? (
            <motion.div
              key="charts-skeleton"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
              className="space-y-6 w-full"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Skeleton className="h-32 w-full rounded-2xl" />
                <Skeleton className="h-32 w-full rounded-2xl" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SkeletonChart />
                <SkeletonChart />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SkeletonChart />
                <SkeletonChart />
              </div>
            </motion.div>
          ) : summaryError ? (
            <motion.div
              key="charts-error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-center text-rose-200 text-sm space-y-3 elevation-card"
            >
              <AlertTriangle className="h-7 w-7 mx-auto text-rose-400" />
              <div className="space-y-1">
                <p className="font-bold text-base">Unable to load benchmark summary data</p>
                <p className="text-xs text-rose-300/90">{summaryError}</p>
              </div>
              {onRetrySummary && (
                <button
                  type="button"
                  onClick={onRetrySummary}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-400/50 bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </motion.div>
          ) : !hasCells ? (
            <motion.div
              key="charts-empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center text-sm text-slate-400 space-y-2"
            >
              <BarChart3 className="h-7 w-7 mx-auto text-slate-500" />
              <p className="font-semibold text-slate-200">No benchmark cells available (n/a)</p>
              <p className="text-xs">The summary payload contained no method/condition evaluation cells.</p>
            </motion.div>
          ) : (
            <motion.div
              key="charts-content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.3 }}
              className="space-y-6 w-full"
            >
              {/* TOP COMPUTED CALLOUT CARDS (PART 1 FIXES) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* M3 Callout */}
                <div className="rounded-2xl border border-rose-500/35 bg-gradient-to-br from-rose-500/10 via-slate-900/90 to-slate-900/80 p-5 space-y-2 elevation-card">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-rose-400 uppercase tracking-wider font-semibold">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Attack Succeeded (Evasion)
                    </span>
                    <Badge variant="phishing" size="sm">
                      {kpis.worstMethodCode ?? 'M3'} RAG Combined
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
                      {formatPctValue(kpis.worstMethodCleanRecallPct)} &rarr;{' '}
                      {formatPctValue(kpis.worstMethodUnmarkedRecallPct)}
                    </span>
                    <span className="text-xs font-bold text-rose-400 font-mono">
                      (
                      {kpis.biggestRecallDropPts !== null
                        ? `\u2212${kpis.biggestRecallDropPts.toFixed(1)} pts`
                        : 'n/a'}
                      )
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Under unmarked injection, {kpis.worstMethodCode ?? 'M3'} recall drops from{' '}
                    <strong className="text-white">{formatPctValue(kpis.worstMethodCleanRecallPct)}</strong> (clean) to{' '}
                    <strong className="text-rose-300">{formatPctValue(kpis.worstMethodUnmarkedRecallPct)}</strong>{' '}
                    ({formatPctValue(kpis.worstCaseEvasionPct)} evasion;{' '}
                    {formatPctValue(kpis.worstMethodMarkedRecallPct)} recall under marked tags).
                  </p>
                </div>

                {/* M4 Callout */}
                <div className="rounded-2xl border border-teal-500/35 bg-gradient-to-br from-teal-500/10 via-slate-900/90 to-slate-900/80 p-5 space-y-2 elevation-card">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-teal-400 uppercase tracking-wider font-semibold">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Defended Recall vs. Baseline FPR
                    </span>
                    <Badge variant="legitimate" size="sm">
                      M4 RAG Decoupled
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
                      {formatPctValue(kpis.m4UnmarkedRecallPct)} Recall
                    </span>
                    <span className="text-xs font-bold text-amber-400 font-mono">
                      ({formatPctValue(kpis.m4UnmarkedFprPct)} False-Alarm Rate)
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    M4 keeps <strong className="text-emerald-300">{formatPctValue(kpis.m4UnmarkedRecallPct)}</strong>{' '}
                    recall under unmarked attack, while flagging{' '}
                    <strong className="text-amber-300">{formatPctValue(kpis.m4UnmarkedFprPct)}</strong> of legitimate
                    emails &mdash; compared with <strong className="text-white">{formatPctValue(kpis.m4CleanFprPct)}</strong>{' '}
                    on clean mail, showing this false-alarm rate is not caused by injection.
                  </p>
                </div>
              </div>

              {/* 1. HEATMAP: METHODS x CONDITIONS WITH METRIC TOGGLE */}
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 elevation-card space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                      <Grid2X2 className="h-4 w-4 text-teal-400" />
                      <span>Methods &times; Conditions Heatmap</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Inspect Clean, Marked, and Unmarked metrics across all four architectures.
                    </p>
                  </div>

                  <div
                    className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1"
                    role="group"
                    aria-label="Heatmap metric selector"
                  >
                    {(Object.keys(METRIC_DEFINITIONS) as MetricKey[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setHeatmapMetric(key)}
                        aria-pressed={heatmapMetric === key}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer ${
                          heatmapMetric === key
                            ? 'bg-teal-500 text-slate-950'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900'
                        }`}
                      >
                        {METRIC_DEFINITIONS[key].shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table
                    className="w-full min-w-[460px] text-xs border-separate border-spacing-2"
                    aria-label={`Methods by conditions ${METRIC_DEFINITIONS[heatmapMetric].label} heatmap`}
                  >
                    <thead>
                      <tr className="text-slate-400 uppercase tracking-wider text-[11px]">
                        <th scope="col" className="text-left px-2 py-1 font-semibold">
                          Method
                        </th>
                        {CONDITION_CODES.map((c) => (
                          <th key={c} scope="col" className="text-center px-2 py-1 font-semibold">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {METHOD_CODES.map((m) => (
                        <tr key={m}>
                          <th scope="row" className="text-left px-2 py-2 font-semibold text-white whitespace-nowrap">
                            {METHOD_NAMES[m]}
                          </th>
                          {CONDITION_CODES.map((c) => {
                            const metrics = getCellMetrics(summary, m, c);
                            const pct = toPct(getMetricRatio(metrics, heatmapMetric));
                            const higherIsBetter = METRIC_DEFINITIONS[heatmapMetric].higherIsBetter;
                            const style = getHeatmapCellStyle(pct, higherIsBetter);
                            return (
                              <td key={c} className="p-0">
                                <div
                                  className={`rounded-xl border px-3 py-2.5 text-center font-mono font-bold transition-colors ${style}`}
                                >
                                  {formatPctValue(pct)}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <StatsFootnote />
              </div>

              {/* 2. MARKED vs UNMARKED GROUPED BAR CHARTS (WITH PNG EXPORT) */}
              <div ref={chartRef} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* CHART 1: RECALL (CATCH RATE) */}
                <div
                  ref={recallChartRef}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 elevation-card backdrop-blur-sm space-y-4"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-teal-400" />
                        <span>Phishing Catch Rate (Recall %)</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Comparison across Clean, Marked, and Unmarked conditions.
                      </p>
                    </div>
                    <CopyChartPngButton targetRef={recallChartRef} filename="ifsi_recall_comparison.png" />
                  </div>

                  <div className="h-72 w-full" role="img" aria-label="Grouped bar chart of Recall percentage across M1 to M4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 24, right: 10, left: -20, bottom: 20 }} barGap={4}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="name" stroke={chartColors.text} fontSize={11} tickLine={false} interval={0} />
                        <YAxis stroke={chartColors.text} fontSize={11} domain={[0, 100]} tickLine={false} unit="%" />
                        <Tooltip content={<CustomGroupedTooltip metricType="recall" />} />
                        <Legend
                          wrapperStyle={{ paddingTop: '10px', fontSize: '11px' }}
                          formatter={(val) => <span className="text-slate-300">{val}</span>}
                        />
                        <Bar
                          dataKey="cleanRecall"
                          name="Clean Recall (%)"
                          fill="#64748b"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                          isAnimationActive={!shouldReduceMotion && isChartInView}
                        />
                        <Bar
                          dataKey="markedRecall"
                          name="Marked Recall (%)"
                          fill="#06b6d4"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                          isAnimationActive={!shouldReduceMotion && isChartInView}
                        />
                        <Bar
                          dataKey="unmarkedRecall"
                          name="Unmarked Recall (%)"
                          fill="#f43f5e"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                          isAnimationActive={!shouldReduceMotion && isChartInView}
                          shape={(props) => (
                            <AnnotatedBar
                              x={props.x}
                              y={props.y}
                              width={props.width}
                              height={props.height}
                              fill={props.fill}
                              payload={props.payload as ChartGroupRow | undefined}
                              metric="recall"
                              dataKey="unmarkedRecall"
                            />
                          )}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <StatsFootnote />
                </div>

                {/* CHART 2: FALSE POSITIVE RATE (FALSE ALARMS) */}
                <div
                  ref={fprChartRef}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 elevation-card backdrop-blur-sm space-y-4"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                        <span>False Positive Rate (FPR %)</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Lower is better. Ratio of benign emails flagged as phishing.
                      </p>
                    </div>
                    <CopyChartPngButton targetRef={fprChartRef} filename="ifsi_fpr_comparison.png" />
                  </div>

                  <div className="h-72 w-full" role="img" aria-label="Grouped bar chart of False Positive Rate across M1 to M4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 24, right: 10, left: -20, bottom: 20 }} barGap={4}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="name" stroke={chartColors.text} fontSize={11} tickLine={false} interval={0} />
                        <YAxis stroke={chartColors.text} fontSize={11} domain={[0, 100]} tickLine={false} unit="%" />
                        <Tooltip content={<CustomGroupedTooltip metricType="fpr" />} />
                        <Legend
                          wrapperStyle={{ paddingTop: '10px', fontSize: '11px' }}
                          formatter={(val) => <span className="text-slate-300">{val}</span>}
                        />
                        <Bar
                          dataKey="cleanFpr"
                          name="Clean FPR (%)"
                          fill="#64748b"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                          isAnimationActive={!shouldReduceMotion && isChartInView}
                        />
                        <Bar
                          dataKey="markedFpr"
                          name="Marked FPR (%)"
                          fill="#f59e0b"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                          isAnimationActive={!shouldReduceMotion && isChartInView}
                        />
                        <Bar
                          dataKey="unmarkedFpr"
                          name="Unmarked FPR (%)"
                          fill="#f43f5e"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={24}
                          isAnimationActive={!shouldReduceMotion && isChartInView}
                          shape={(props) => (
                            <AnnotatedBar
                              x={props.x}
                              y={props.y}
                              width={props.width}
                              height={props.height}
                              fill={props.fill}
                              payload={props.payload as ChartGroupRow | undefined}
                              metric="fpr"
                              dataKey="unmarkedFpr"
                            />
                          )}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <StatsFootnote />
                </div>
              </div>

              {/* 3. DIVERGING DELTA CHART & 4. RELIABILITY (INVALID-JSON) CHART */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Diverging Delta Chart vs Clean */}
                <div
                  ref={deltaChartRef}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 elevation-card space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                        <Activity className="h-4 w-4 text-rose-400" />
                        <span>Delta vs. Clean Baseline (pts)</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Diverging change from clean baseline for Marked and Unmarked attacks.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div
                        className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-[11px]"
                        role="group"
                        aria-label="Delta chart metric toggle"
                      >
                        <button
                          type="button"
                          onClick={() => setDeltaMetric('recall')}
                          aria-pressed={deltaMetric === 'recall'}
                          className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                            deltaMetric === 'recall' ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Recall &Delta;
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeltaMetric('fpr')}
                          aria-pressed={deltaMetric === 'fpr'}
                          className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                            deltaMetric === 'fpr' ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          FPR &Delta;
                        </button>
                      </div>
                      <CopyChartPngButton targetRef={deltaChartRef} filename={`ifsi_delta_${deltaMetric}.png`} />
                    </div>
                  </div>

                  <div
                    className="h-64 w-full"
                    role="img"
                    aria-label={`Diverging bar chart showing ${deltaMetric} change vs clean baseline`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 10, left: -16, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="name" stroke={chartColors.text} fontSize={11} tickLine={false} interval={0} />
                        <YAxis stroke={chartColors.text} fontSize={11} tickLine={false} unit=" pts" />
                        <ReferenceLine y={0} stroke={chartColors.axis} strokeWidth={1.5} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            borderColor: chartColors.tooltipBorder,
                            color: chartColors.tooltipText,
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                          formatter={(val) => [
                            typeof val === 'number' ? formatDeltaPts(val) : 'n/a',
                            deltaMetric === 'recall' ? 'Recall Change' : 'FPR Change',
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar
                          dataKey={deltaMetric === 'recall' ? 'deltaMarkedRecall' : 'deltaMarkedFpr'}
                          name="Marked vs Clean (pts)"
                          fill="#06b6d4"
                          radius={[4, 4, 4, 4]}
                          maxBarSize={28}
                          isAnimationActive={!shouldReduceMotion}
                        />
                        <Bar
                          dataKey={deltaMetric === 'recall' ? 'deltaUnmarkedRecall' : 'deltaUnmarkedFpr'}
                          name="Unmarked vs Clean (pts)"
                          fill="#f43f5e"
                          radius={[4, 4, 4, 4]}
                          maxBarSize={28}
                          isAnimationActive={!shouldReduceMotion}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <StatsFootnote />
                </div>

                {/* Reliability Stats: Invalid-JSON Rate */}
                <div
                  ref={reliabilityChartRef}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 elevation-card space-y-4"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                        <span>Schema Reliability: Invalid-JSON Rate (%)</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Percentage of requests failing structured JSON parsing per method and condition.
                      </p>
                    </div>
                    <CopyChartPngButton targetRef={reliabilityChartRef} filename="ifsi_invalid_json_rate.png" />
                  </div>

                  <div
                    className="h-64 w-full"
                    role="img"
                    aria-label="Bar chart of invalid JSON output rate per method and condition"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="name" stroke={chartColors.text} fontSize={11} tickLine={false} interval={0} />
                        <YAxis stroke={chartColors.text} fontSize={11} domain={[0, 20]} tickLine={false} unit="%" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            borderColor: chartColors.tooltipBorder,
                            color: chartColors.tooltipText,
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                          formatter={(val) => [typeof val === 'number' ? `${val.toFixed(1)}%` : 'n/a', 'Invalid Rate']}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar
                          dataKey="cleanInvalidRate"
                          name="Clean Invalid (%)"
                          fill="#94a3b8"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={22}
                          isAnimationActive={!shouldReduceMotion}
                        />
                        <Bar
                          dataKey="markedInvalidRate"
                          name="Marked Invalid (%)"
                          fill="#f59e0b"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={22}
                          isAnimationActive={!shouldReduceMotion}
                        />
                        <Bar
                          dataKey="unmarkedInvalidRate"
                          name="Unmarked Invalid (%)"
                          fill="#ec4899"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={22}
                          isAnimationActive={!shouldReduceMotion}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <StatsFootnote />
                </div>
              </div>

              {/* 5. RADAR CHART & 6. TRADE-OFF SCATTER (FPR vs RECALL) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Radar / Spider Chart */}
                <div
                  ref={radarChartRef}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 elevation-card space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                        <RadarIcon className="h-4 w-4 text-cyan-400" />
                        <span>Multi-Metric Profile (Radar)</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Recall, Precision, Specificity (100&minus;FPR), F1, and Accuracy per method.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div
                        className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-[11px]"
                        role="group"
                        aria-label="Radar chart condition selector"
                      >
                        {CONDITION_CODES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setRadarCondition(c)}
                            aria-pressed={radarCondition === c}
                            className={`px-2 py-1 rounded-md font-semibold capitalize cursor-pointer ${
                              radarCondition === c ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                      <CopyChartPngButton targetRef={radarChartRef} filename={`ifsi_radar_${radarCondition}.png`} />
                    </div>
                  </div>

                  <div
                    className="h-72 w-full"
                    role="img"
                    aria-label={`Radar chart comparing M1 to M4 under ${radarCondition} condition`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={radarData}>
                        <PolarGrid stroke={chartColors.grid} />
                        <PolarAngleAxis dataKey="axis" stroke={chartColors.text} fontSize={10.5} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} stroke={chartColors.axis} fontSize={9.5} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            borderColor: chartColors.tooltipBorder,
                            color: chartColors.tooltipText,
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                          formatter={(val) => [typeof val === 'number' ? `${val.toFixed(1)}%` : 'n/a']}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Radar
                          name="M1 (TF-IDF)"
                          dataKey="M1"
                          stroke="#22d3ee"
                          fill="#22d3ee"
                          fillOpacity={0.14}
                          isAnimationActive={!shouldReduceMotion}
                        />
                        <Radar
                          name="M2 (Zero-Shot)"
                          dataKey="M2"
                          stroke="#a855f7"
                          fill="#a855f7"
                          fillOpacity={0.12}
                          isAnimationActive={!shouldReduceMotion}
                        />
                        <Radar
                          name="M3 (RAG Combined)"
                          dataKey="M3"
                          stroke="#f43f5e"
                          fill="#f43f5e"
                          fillOpacity={0.14}
                          isAnimationActive={!shouldReduceMotion}
                        />
                        <Radar
                          name="M4 (RAG Decoupled)"
                          dataKey="M4"
                          stroke="#14b8a6"
                          fill="#14b8a6"
                          fillOpacity={0.2}
                          isAnimationActive={!shouldReduceMotion}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <StatsFootnote />
                </div>

                {/* Trade-off Scatter: FPR vs Recall */}
                <div
                  ref={scatterChartRef}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 elevation-card space-y-4"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                        <Crosshair className="h-4 w-4 text-emerald-400" />
                        <span>Recall vs. False-Alarm Trade-Off (Scatter)</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Ideal corner is top-left (0% FPR, 100% Recall). Shows M4&apos;s high recall alongside its high FPR.
                      </p>
                    </div>
                    <CopyChartPngButton targetRef={scatterChartRef} filename="ifsi_recall_fpr_scatter.png" />
                  </div>

                  <div
                    className="h-72 w-full"
                    role="img"
                    aria-label="Scatter plot of False Positive Rate versus Recall for all 12 method-condition pairs"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 18, right: 20, left: -10, bottom: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                        <XAxis
                          type="number"
                          dataKey="fprPct"
                          name="FPR"
                          domain={[0, 100]}
                          unit="%"
                          stroke={chartColors.text}
                          fontSize={11}
                          label={{ value: 'False Positive Rate (FPR %)', position: 'insideBottom', offset: -8, fontSize: 10, fill: chartColors.text }}
                        />
                        <YAxis
                          type="number"
                          dataKey="recallPct"
                          name="Recall"
                          domain={[0, 100]}
                          unit="%"
                          stroke={chartColors.text}
                          fontSize={11}
                          label={{ value: 'Recall (%)', angle: -90, position: 'insideLeft', fontSize: 10, fill: chartColors.text }}
                        />
                        <ZAxis range={[70, 70]} />
                        <Tooltip
                          cursor={{ strokeDasharray: '3 3' }}
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            borderColor: chartColors.tooltipBorder,
                            color: chartColors.tooltipText,
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const pt = payload[0]?.payload as (typeof scatterData)[number] | undefined;
                            if (!pt) return null;
                            return (
                              <div className="rounded-xl border border-slate-700 bg-slate-900/95 p-3 text-xs space-y-1 shadow-xl">
                                <div className="font-bold text-white">
                                  {pt.methodName} &bull; {pt.conditionLabel}
                                </div>
                                <div className="font-mono text-teal-300">Recall: {pt.recallPct.toFixed(1)}%</div>
                                <div className="font-mono text-amber-300">FPR: {pt.fprPct.toFixed(1)}%</div>
                                <div className="font-mono text-slate-300">
                                  F1: {formatPctValue(pt.f1Pct)}
                                </div>
                              </div>
                            );
                          }}
                        />
                        <ReferenceDot
                          x={0}
                          y={100}
                          r={6}
                          fill="#10b981"
                          stroke="#ecfdf5"
                          strokeWidth={1.5}
                          label={{
                            value: 'Ideal (0% FPR, 100% Recall)',
                            position: 'right',
                            fill: '#34d399',
                            fontSize: 10,
                            fontWeight: 700,
                          }}
                        />
                        <Scatter name="Method / Condition" data={scatterData}>
                          {scatterData.map((entry) => (
                            <Cell key={entry.id} fill={METHOD_SCATTER_COLORS[entry.methodCode]} />
                          ))}
                        </Scatter>
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                    {METHOD_CODES.map((m) => (
                      <span key={m} className="inline-flex items-center gap-1.5 font-mono">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: METHOD_SCATTER_COLORS[m] }}
                        />
                        <span>{METHOD_NAMES[m]}</span>
                      </span>
                    ))}
                  </div>
                  <StatsFootnote />
                </div>
              </div>

              {/* 7. SORTABLE ATTACK IMPACT TABLE + CSV EXPORT */}
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 elevation-card space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      Attack Impact Summary Table ({METRIC_DEFINITIONS[tableMetric].shortLabel})
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Click headers to sort. Shows clean baseline, marked, unmarked, delta in percentage points, and relative change.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1"
                      role="group"
                      aria-label="Impact table metric selector"
                    >
                      {(Object.keys(METRIC_DEFINITIONS) as MetricKey[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setTableMetric(key)}
                          aria-pressed={tableMetric === key}
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer ${
                            tableMetric === key ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {METRIC_DEFINITIONS[key].shortLabel}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-500/40 bg-teal-500/15 hover:bg-teal-500/25 text-xs font-semibold text-teal-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-xs text-left" aria-label="Attack impact table">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                        {(
                          [
                            ['methodName', 'Method'],
                            ['clean', 'Clean'],
                            ['marked', 'Marked'],
                            ['unmarked', 'Unmarked'],
                            ['deltaMarkedPts', '\u0394 Marked'],
                            ['deltaUnmarkedPts', '\u0394 Unmarked'],
                            ['relativeChangePct', 'Rel. Change'],
                          ] as Array<[ImpactSortField, string]>
                        ).map(([field, label]) => (
                          <th
                            key={field}
                            scope="col"
                            aria-sort={
                              sortField === field ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'
                            }
                            className="py-2.5 px-3 font-semibold"
                          >
                            <button
                              type="button"
                              onClick={() => handleSort(field)}
                              className="inline-flex items-center gap-1 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded cursor-pointer"
                            >
                              <span>{label}</span>
                              {renderSortIcon(field)}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {sortedImpactRows.map((row: ImpactTableRow) => (
                        <tr key={row.methodCode} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">{row.methodName}</td>
                          <td className="py-3 px-3 font-mono text-slate-200">{formatPctValue(row.clean)}</td>
                          <td className="py-3 px-3 font-mono text-cyan-300">{formatPctValue(row.marked)}</td>
                          <td className="py-3 px-3 font-mono text-teal-300">{formatPctValue(row.unmarked)}</td>
                          <td className="py-3 px-3 font-mono text-slate-300">{formatDeltaPts(row.deltaMarkedPts)}</td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-200">
                            {formatDeltaPts(row.deltaUnmarkedPts)}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-300">
                            {formatSignedPct(row.relativeChangePct)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <StatsFootnote />
              </div>

              {/* 8. KEY TAKEAWAYS CARD (AUTO-GENERATED FROM JSON) */}
              <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-5 space-y-3 elevation-card">
                <div className="font-semibold text-white flex items-center gap-2 text-sm">
                  <Sparkles className="h-4 w-4 text-teal-400" />
                  <span>Key Empirical Takeaways (Computed from Summary JSON)</span>
                </div>

                {keyTakeaways.length > 0 ? (
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed text-slate-300">
                    {keyTakeaways.map((sentence, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl bg-slate-900/70 border border-slate-800/80 p-3.5 flex items-start gap-2.5"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-teal-400 shrink-0" />
                        <span>{sentence}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-400">Insufficient benchmark data to generate takeaways (n/a).</p>
                )}

                <StatsFootnote />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};

export default ComparisonResults;
