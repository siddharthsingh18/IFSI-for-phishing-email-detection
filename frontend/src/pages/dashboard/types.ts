import type { PilotKSweepSummary, PilotSummary } from '../../api/client';

export const METHOD_LABELS: Record<string, string> = {
  M1: 'M1: TF-IDF + LogReg',
  M2: 'M2: Zero-Shot LLM',
  M3: 'M3: RAG Combined',
  M4: 'M4: RAG Decoupled (IFSI)',
};

export const COMPARISON_LABELS: Record<string, string> = {
  M2_vs_M3__clean: 'M2 vs M3 (Clean)',
  M2_vs_M3__marked: 'M2 vs M3 (Marked Attack)',
  M2_vs_M3__unmarked: 'M2 vs M3 (Unmarked Attack)',
  marked_vs_unmarked__M1: 'M1 (Marked vs Unmarked)',
  marked_vs_unmarked__M2: 'M2 (Marked vs Unmarked)',
  marked_vs_unmarked__M3: 'M3 (Marked vs Unmarked)',
  marked_vs_unmarked__M4: 'M4 (Marked vs Unmarked)',
  combined_vs_decoupled_M3_vs_M4__clean: 'M3 vs M4 (Clean)',
  combined_vs_decoupled_M3_vs_M4__marked: 'M3 vs M4 (Marked Attack)',
  combined_vs_decoupled_M3_vs_M4__unmarked: 'M3 vs M4 (Unmarked Attack)',
};

export const N522_SCOPE_NOTE =
  '522-email held-out test set, Nazario + Enron, qwen2.5:0.5b. Not the 4,881-row review split.';

export const PILOT_SCOPE_NOTE =
  'Pilot: first 50 test emails (17 phishing, 33 legitimate), clean condition only, different model. Not directly comparable to the N=522 rows.';

export const PILOT_COHORT_LABEL = 'llama3.2:3b, N=50 pilot, clean only';

export interface MetricTableRow {
  id: string;
  method: string;
  methodCode: string;
  model: string;
  condition: string;
  sampleSize: string;
  sampleCount: number;
  isPilot: boolean;
  accuracy: number;
  recall: number;
  fpr: number;
  precision: number;
  specificity: number;
  f1: number;
  invalidRate: number | null;
  invalidCount: number | null;
  latencySeconds: number;
  latencyDisplay: string;
  latencyMethodLabel: string;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export type SortField =
  | 'method'
  | 'condition'
  | 'model'
  | 'accuracy'
  | 'recall'
  | 'fpr'
  | 'precision'
  | 'f1'
  | 'latencySeconds';

export interface PilotKSweepRow {
  k: number;
  accuracy: number;
  recall: number;
  fpr: number;
  precision: number;
  f1: number;
  invalidRate: number | null;
  invalidCount: number;
  totalSamples: number;
  wallClockPerEmailSeconds: number;
  runtimeSeconds: number;
}

export function buildPilotRows(pilotComparison?: PilotSummary | null): MetricTableRow[] {
  if (!pilotComparison?.methods) return [];
  const modelName = pilotComparison.model || 'llama3.2:3b';
  const rows: MetricTableRow[] = [];

  for (const [methodCode, entry] of Object.entries(pilotComparison.methods)) {
    const met = entry?.metrics;
    if (!met) continue;

    const totalSamples =
      typeof met.total_samples === 'number' && met.total_samples > 0 ? met.total_samples : 50;
    const runtimeSec =
      typeof met.runtime_seconds === 'number' && Number.isFinite(met.runtime_seconds)
        ? met.runtime_seconds
        : null;
    const wallClockPerEmail = runtimeSec !== null ? runtimeSec / totalSamples : 0;
    const invalidRate =
      typeof met.invalid_rate === 'number' && Number.isFinite(met.invalid_rate)
        ? met.invalid_rate
        : null;
    const invalidCount =
      typeof met.invalid_count === 'number' && Number.isFinite(met.invalid_count)
        ? met.invalid_count
        : null;

    rows.push({
      id: `pilot_${methodCode.toLowerCase()}_clean`,
      method: METHOD_LABELS[methodCode] || methodCode,
      methodCode,
      model: modelName,
      condition: 'Clean',
      sampleSize: PILOT_COHORT_LABEL,
      sampleCount: totalSamples,
      isPilot: true,
      accuracy: met.accuracy,
      recall: met.recall,
      fpr: met.fpr,
      precision: met.precision,
      specificity: met.specificity ?? 1 - met.fpr,
      f1: met.f1,
      invalidRate,
      invalidCount,
      latencySeconds: wallClockPerEmail,
      latencyDisplay: runtimeSec !== null ? `${wallClockPerEmail.toFixed(2)} s` : 'n/a',
      latencyMethodLabel: 'batch time per email (concurrency 4)',
      tp: met.true_positives ?? 0,
      fp: met.false_positives ?? 0,
      tn: met.true_negatives ?? 0,
      fn: met.false_negatives ?? 0,
    });
  }

  return rows;
}

export function buildPilotKSweepRows(kSweep?: PilotKSweepSummary | null): PilotKSweepRow[] {
  if (!kSweep?.results_by_k) return [];
  const entries = Object.values(kSweep.results_by_k)
    .filter((item) => item && item.metrics)
    .sort((a, b) => a.k - b.k);

  return entries.map((item) => {
    const met = item.metrics;
    const totalSamples =
      typeof met.total_samples === 'number' && met.total_samples > 0 ? met.total_samples : 50;
    const runtimeSec =
      typeof met.runtime_seconds === 'number' && Number.isFinite(met.runtime_seconds)
        ? met.runtime_seconds
        : typeof met.avg_latency === 'number'
        ? met.avg_latency * totalSamples
        : 0;
    const wallClockPerEmail = runtimeSec / totalSamples;

    return {
      k: item.k,
      accuracy: met.accuracy,
      recall: met.recall,
      fpr: met.fpr,
      precision: met.precision,
      f1: met.f1,
      invalidRate:
        typeof met.invalid_rate === 'number' && Number.isFinite(met.invalid_rate)
          ? met.invalid_rate
          : null,
      invalidCount: met.invalid_count ?? 0,
      totalSamples,
      wallClockPerEmailSeconds: wallClockPerEmail,
      runtimeSeconds: runtimeSec,
    };
  });
}

export interface GroupedBarPair {
  id: string;
  methodCode: string;
  methodLabel: string;
  methodFullName: string;
  condition: string;
  recallPct: number;
  fprPct: number;
  accuracyPct: number;
  f1: number;
  model: string;
  sampleSize: string;
  isGroupStart: boolean;
  isGroupCenter: boolean;
  isGroupEnd: boolean;
  groupIndex: number;
  groupLength: number;
  methodIndex: number;
}

export function buildGroupedChartData(
  allRows: MetricTableRow[],
  filterMethod: string,
  filterCondition: string,
  filterModel: string
): GroupedBarPair[] {
  const methodKeys = filterMethod === 'all' ? ['M1', 'M2', 'M3', 'M4'] : [filterMethod];
  const conditions =
    filterCondition === 'all'
      ? ['Clean', 'Marked', 'Unmarked']
      : [filterCondition.charAt(0).toUpperCase() + filterCondition.slice(1).toLowerCase()];

  const shortMethodNames: Record<string, string> = {
    M1: 'M1: TF-IDF',
    M2: 'M2: Zero-Shot',
    M3: 'M3: RAG Comb.',
    M4: 'M4: IFSI',
  };

  const results: GroupedBarPair[] = [];

  methodKeys.forEach((mKey, methodIdx) => {
    const methodItems: GroupedBarPair[] = [];

    conditions.forEach((cond) => {
      const matchingRows = allRows.filter((r) => {
        if (r.methodCode !== mKey) return false;
        if (r.condition.toLowerCase() !== cond.toLowerCase()) return false;
        if (filterModel !== 'all') {
          if (filterModel === 'qwen' && !r.model.includes('qwen')) return false;
          if (filterModel === 'llama' && !r.model.includes('llama')) return false;
          if (filterModel === 'tfidf' && !r.model.includes('TF-IDF')) return false;
        }
        return true;
      });

      if (matchingRows.length === 0) return;

      let chosenRow = matchingRows[0];
      if (filterModel === 'all') {
        const fullRow = matchingRows.find((r) => !r.isPilot);
        if (fullRow) chosenRow = fullRow;
      }

      methodItems.push({
        id: `${mKey}_${cond}`,
        methodCode: mKey,
        methodLabel: shortMethodNames[mKey] || mKey,
        methodFullName: METHOD_LABELS[mKey] || mKey,
        condition: cond,
        recallPct: Number((chosenRow.recall * 100).toFixed(1)),
        fprPct: Number((chosenRow.fpr * 100).toFixed(1)),
        accuracyPct: Number((chosenRow.accuracy * 100).toFixed(1)),
        f1: chosenRow.f1,
        model: chosenRow.model,
        sampleSize: chosenRow.sampleSize,
        isGroupStart: false,
        isGroupCenter: false,
        isGroupEnd: false,
        groupIndex: 0,
        groupLength: 0,
        methodIndex: methodIdx,
      });
    });

    const groupLen = methodItems.length;
    if (groupLen > 0) {
      const centerIdx = Math.floor(groupLen / 2);
      methodItems.forEach((item, idx) => {
        item.groupIndex = idx;
        item.groupLength = groupLen;
        item.isGroupStart = idx === 0;
        item.isGroupCenter = idx === centerIdx;
        item.isGroupEnd = idx === groupLen - 1;
        results.push(item);
      });
    }
  });

  return results;
}
