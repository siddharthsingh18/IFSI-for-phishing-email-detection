import React, { useRef, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Card } from '../../components/Card';
import { SkeletonChart } from '../../components/Skeleton';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { Info } from 'lucide-react';
import { fadeInUp, staggerContainer } from '../../lib/motion';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import type { ChartThemeColors } from '../../hooks/useTheme';
import { PILOT_SCOPE_NOTE, type GroupedBarPair } from './types';

interface LatencyChartDatum {
  name: string;
  fullName: string;
  model: string;
  sampleSize: string;
  recallPct: number;
  fprPct: number;
  accuracyPct: number;
  latencyMs: number;
  rawLatencyMs: number;
  latencyDisplay: string;
  latencyMethodLabel: string;
  id?: string;
  isPilot?: boolean;
}

interface CustomChartTooltipProps {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string; payload?: LatencyChartDatum & GroupedBarPair }>;
  label?: string;
  isLatency?: boolean;
}

const CustomChartTooltip: React.FC<CustomChartTooltipProps> = ({
  active,
  payload,
  label,
  isLatency = false,
}) => {
  if (active && payload && payload.length && payload[0]?.payload) {
    const dataItem = payload[0].payload;
    const isGrouped = Boolean(dataItem.methodFullName && dataItem.condition);

    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 p-3.5 elevation-modal backdrop-blur-md text-xs space-y-2 min-w-[230px]">
        <div className="border-b border-slate-800 pb-1.5">
          <p className="font-bold text-white text-xs">
            {isGrouped ? dataItem.methodFullName : dataItem.fullName || label}
          </p>
          <div className="flex items-center justify-between gap-2 text-[10px] text-teal-400 font-mono mt-0.5">
            <span>{isGrouped ? `Condition: ${dataItem.condition}` : dataItem.model}</span>
            <span>{dataItem.sampleSize}</span>
          </div>
        </div>

        <div className="space-y-1">
          {payload.map((entry, index) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <span style={{ color: entry.color }} className="font-medium text-[11px] flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                {isLatency ? dataItem.latencyMethodLabel || entry.name : entry.name}:
              </span>
              <span className="font-mono text-white font-bold">
                {isLatency
                  ? dataItem.latencyDisplay
                  : entry.value !== undefined
                  ? `${entry.value.toLocaleString()}%`
                  : ''}
              </span>
            </div>
          ))}
        </div>

        {isLatency && (
          <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[10px] text-slate-300 font-mono">
            <span>Measurement:</span>
            <span className={dataItem.isPilot ? 'text-purple-300 font-semibold' : 'text-teal-300'}>
              {dataItem.latencyMethodLabel}
            </span>
          </div>
        )}

        {isGrouped && dataItem.recallPct !== undefined && dataItem.fprPct !== undefined && (
          <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono">
            <span className="text-slate-400">Net Catch Margin:</span>
            <span
              className={
                dataItem.recallPct - dataItem.fprPct > 50
                  ? 'text-teal-400 font-bold'
                  : dataItem.recallPct - dataItem.fprPct < 0
                  ? 'text-rose-400 font-bold'
                  : 'text-amber-400 font-semibold'
              }
            >
              {(dataItem.recallPct - dataItem.fprPct).toFixed(1)}%
            </span>
          </div>
        )}
      </div>
    );
  }
  return null;
};

interface CustomGroupedTickProps {
  x?: number;
  y?: number;
  payload?: unknown;
  index?: number;
  data: GroupedBarPair[];
  chartColors: ChartThemeColors;
}

const CustomGroupedTick: React.FC<CustomGroupedTickProps> = ({
  x = 0,
  y = 0,
  index = 0,
  data,
  chartColors,
}) => {
  const item = data[index];
  if (!item) return null;

  const isM4 = item.methodCode === 'M4';

  return (
    <g className="select-none">
      {/* 1. Condition label directly below the bar pair (Clean / Marked / Unmarked) */}
      <text
        x={x}
        y={y + 14}
        textAnchor="middle"
        fill={chartColors.text}
        fontSize={9.5}
        fontWeight={500}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {item.condition}
      </text>

      {/* 2. Vertical Divider between Method Groups on Axis */}
      {item.isGroupStart && index > 0 && (
        <line
          x1={x - 24}
          y1={y + 6}
          x2={x - 24}
          y2={y + 54}
          stroke={chartColors.grid || '#334155'}
          strokeWidth={1}
          strokeDasharray="2 2"
          strokeOpacity={0.8}
        />
      )}

      {/* 3. Method Group Header (Rendered on the center condition of each group) */}
      {item.isGroupCenter && (
        <g>
          {item.groupLength >= 3 && (
            <path
              d={`M ${x - 28} ${y + 22} L ${x - 28} ${y + 25} L ${x + 28} ${y + 25} L ${x + 28} ${y + 22}`}
              fill="none"
              stroke={isM4 ? '#14b8a6' : '#475569'}
              strokeWidth={1.5}
              strokeOpacity={0.85}
            />
          )}

          <text
            x={x}
            y={y + 38}
            textAnchor="middle"
            fill={isM4 ? '#2dd4bf' : '#f8fafc'}
            fontSize={11}
            fontWeight={700}
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            letterSpacing="0.01em"
          >
            {item.methodLabel}
          </text>

          <text
            x={x}
            y={y + 51}
            textAnchor="middle"
            fill={isM4 ? '#5eead4' : '#94a3b8'}
            fontSize={9}
            fontFamily="ui-monospace, monospace"
            fillOpacity={0.85}
          >
            {item.model.split(':')[0]} &bull; {item.isGroupCenter && item.sampleSize.includes('pilot') ? 'N=50 pilot' : item.sampleSize}
          </text>
        </g>
      )}
    </g>
  );
};

export interface PerformanceChartsProps {
  isLoading: boolean;
  chartData: LatencyChartDatum[];
  groupedChartData: GroupedBarPair[];
  chartColors: ChartThemeColors;
  filterModel: string;
}

export const PerformanceCharts: React.FC<PerformanceChartsProps> = ({
  isLoading,
  chartData,
  groupedChartData,
  chartColors,
  filterModel,
}) => {
  const shouldReduceMotion = usePrefersReducedMotion();
  const chartRef = useRef<HTMLDivElement>(null);
  const isChartInView = useInView(chartRef, { once: true, amount: 0.2 });

  // Dynamically identify slowest configuration from the real chartData
  const { slowestIndex, slowestItem, slowestFullItem } = useMemo(() => {
    if (!chartData || chartData.length === 0) {
      return { slowestIndex: -1, slowestItem: null, slowestFullItem: null };
    }
    let maxIdx = 0;
    let maxVal = chartData[0].rawLatencyMs;
    let fullSlowest: LatencyChartDatum | null = chartData[0].isPilot ? null : chartData[0];

    for (let i = 0; i < chartData.length; i++) {
      const item = chartData[i];
      if (item.rawLatencyMs > maxVal) {
        maxVal = item.rawLatencyMs;
        maxIdx = i;
      }
      if (!item.isPilot && (!fullSlowest || item.rawLatencyMs > fullSlowest.rawLatencyMs)) {
        fullSlowest = item;
      }
    }
    return {
      slowestIndex: maxIdx,
      slowestItem: chartData[maxIdx],
      slowestFullItem: fullSlowest,
    };
  }, [chartData]);

  const formatLogTick = (val: number): string => {
    if (val >= 1000) return `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}s`;
    return `${val}ms`;
  };

  return (
    <div className="relative">
      <AnimatePresence mode="popLayout" initial={false}>
        {isLoading ? (
          <motion.div
            key="charts-skeleton"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full"
          >
            <SkeletonChart
              title="Recall (Catch Rate) vs. FPR (False Alarms)"
              subtitle="Evaluating evasion resistance across configurations"
            />
            <SkeletonChart
              title="Latency & Batch Time Comparison (Log Scale)"
              subtitle="Comparing N=522 per-request latency and N=50 pilot batch time"
            />
          </motion.div>
        ) : (
          <motion.div
            key="charts-content"
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full"
          >
            {/* Chart 1: Grouped Recall vs. FPR */}
            <motion.div variants={fadeInUp} className="h-full min-w-0 w-full">
              <Card variant="elevated" padding="md" className="h-full flex flex-col justify-between min-w-0 overflow-hidden">
                <div>
                  <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-800 gap-3">
                    <div>
                      <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                        Recall (Phishing Catch) vs. FPR (False Alarms)
                        {filterModel === 'llama' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 text-purple-300 border border-purple-500/30 font-semibold">
                            llama3.2:3b, N=50 pilot, clean only
                          </span>
                        ) : filterModel === 'qwen' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-teal-500/15 text-teal-300 border border-teal-500/30 font-semibold">
                            qwen2.5:0.5b N=522
                          </span>
                        ) : filterModel === 'tfidf' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700 font-semibold">
                            TF-IDF Baseline
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700/80">
                            Full Benchmark Split [N=522]
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Grouped by method (M1–M4), with Clean, Marked, and Unmarked bar-pairs side by side.
                      </p>
                    </div>
                  </div>

                  <div ref={chartRef} className="overflow-x-auto pt-4 pb-2 overscroll-x-contain scrollbar-thin">
                    <div className="w-full min-w-[560px] h-96">
                      {groupedChartData.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-xs text-slate-500">
                          No benchmark configurations match the selected filters.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={groupedChartData}
                            margin={{ top: 12, right: 16, left: -14, bottom: 58 }}
                            barGap={2}
                            barCategoryGap="16%"
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                            <XAxis
                              dataKey="id"
                              stroke={chartColors.axis}
                              interval={0}
                              height={65}
                              tick={<CustomGroupedTick data={groupedChartData} chartColors={chartColors} />}
                            />
                            <YAxis
                              stroke={chartColors.axis}
                              tick={{ fill: chartColors.text, fontSize: 10 }}
                              unit="%"
                              domain={[0, 100]}
                            />
                            <Tooltip content={<CustomChartTooltip />} />
                            <Legend
                              verticalAlign="top"
                              align="right"
                              wrapperStyle={{
                                paddingBottom: 14,
                                fontSize: 11,
                                color: chartColors.legendText,
                              }}
                              iconType="circle"
                              iconSize={7}
                            />
                            <Bar
                              dataKey="recallPct"
                              name="Recall (Catch %)"
                              fill="#14b8a6"
                              radius={[3, 3, 0, 0]}
                              isAnimationActive={!shouldReduceMotion && isChartInView}
                              animationDuration={shouldReduceMotion ? 0 : 900}
                              animationEasing="ease-out"
                            />
                            <Bar
                              dataKey="fprPct"
                              name="FPR (False Alarm %)"
                              fill="#f43f5e"
                              radius={[3, 3, 0, 0]}
                              isAnimationActive={!shouldReduceMotion && isChartInView}
                              animationDuration={shouldReduceMotion ? 0 : 900}
                              animationEasing="ease-out"
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>
                  <div className="sm:hidden flex items-center justify-end text-[10px] text-teal-400/90 font-mono pt-1">
                    <span>Swipe horizontally to inspect all methods &rarr;</span>
                  </div>
                </div>
              </Card>
            </motion.div>

            {/* Chart 2: Log-Scale Latency Comparison (N=522 per-request vs N=50 batch time) */}
            <motion.div variants={fadeInUp} className="h-full min-w-0 w-full">
              <Card variant="elevated" padding="md" className="h-full flex flex-col justify-between min-w-0 overflow-hidden">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                        Latency &amp; Batch Time (Log Scale)
                        {slowestItem && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 text-purple-300 border border-purple-500/30 font-semibold">
                            Slowest: {slowestItem.latencyDisplay}
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-400">
                        N=522 shows mean per-request latency (ms); N=50 pilot shows batch time per email (concurrency 4).
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto pt-4 pb-2 overscroll-x-contain scrollbar-thin">
                    <div className="w-full min-w-[560px] h-96">
                      {chartData.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-xs text-slate-500">
                          No timing data matches the selected filters.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={chartData}
                            margin={{ top: 24, right: 16, left: 4, bottom: 52 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                            <XAxis
                              dataKey="name"
                              stroke={chartColors.axis}
                              tick={{ fill: chartColors.text, fontSize: 10 }}
                              angle={-25}
                              textAnchor="end"
                              interval={0}
                            />
                            <YAxis
                              scale="log"
                              domain={[0.1, 10000]}
                              ticks={[0.3, 1, 10, 100, 500, 1000, 3000]}
                              tickFormatter={formatLogTick}
                              stroke={chartColors.axis}
                              tick={{ fill: chartColors.text, fontSize: 10 }}
                            />
                            <Tooltip content={<CustomChartTooltip isLatency />} />
                            <Legend
                              verticalAlign="top"
                              align="right"
                              wrapperStyle={{ paddingBottom: 10, fontSize: 11, color: chartColors.legendText }}
                            />
                            <Bar
                              dataKey="latencyMs"
                              name="Log Latency (N=522 per-request / N=50 batch time)"
                              radius={[4, 4, 0, 0]}
                              isAnimationActive={!shouldReduceMotion && isChartInView}
                              animationDuration={shouldReduceMotion ? 0 : 800}
                              animationEasing="ease-out"
                            >
                              {chartData.map((entry, index) => (
                                <Cell
                                  key={`cell-lat-${index}`}
                                  fill={entry.isPilot ? '#a855f7' : '#0ea5e9'}
                                  stroke={index === slowestIndex ? '#e9d5ff' : undefined}
                                  strokeWidth={index === slowestIndex ? 1.5 : 0}
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>
                  <div className="sm:hidden flex items-center justify-end text-[10px] text-teal-400/90 font-mono pt-1">
                    <span>Swipe horizontally to inspect all methods &rarr;</span>
                  </div>
                </div>

                {/* Data-driven Latency Context Note */}
                {slowestItem && (
                  <div className="mt-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300">
                    <Info className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                    <div className="leading-relaxed space-y-1">
                      <div>
                        <span className="font-bold text-white">Slowest configuration: </span>
                        {slowestItem.fullName} at{' '}
                        <span className="font-mono font-bold text-purple-300">{slowestItem.latencyDisplay}</span> (
                        {slowestItem.latencyMethodLabel}).
                        {slowestFullItem && slowestFullItem.id !== slowestItem.id && (
                          <>
                            {' '}
                            On N=522, the slowest configuration is {slowestFullItem.fullName} at{' '}
                            <span className="font-mono font-bold text-teal-300">
                              {slowestFullItem.latencyDisplay}
                            </span>{' '}
                            ({slowestFullItem.latencyMethodLabel}).
                          </>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">{PILOT_SCOPE_NOTE}</p>
                    </div>
                  </div>
                )}
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PerformanceCharts;
