import React from 'react';
import {
  FlaskConical,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  FileText,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '../../components/Badge';
import { MethodResultCard } from '../../components/MethodResultCard';
import { ViewDensityToggle, type ViewDensity } from '../../components/ViewDensityToggle';
import { Skeleton, SkeletonMethodCard } from '../../components/Skeleton';
import { motion, AnimatePresence } from 'framer-motion';
import { fadeInUp, staggerContainer } from '../../lib/motion';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import type {
  PresetSample,
  ClassificationResult,
  InjectResponse,
  ModelCatalogEntry,
} from '../../api/client';
import { formatFamilyTitle, type AttackFamilyMeta } from './types';

export interface SynthesisWorkbenchProps {
  presets: Record<string, PresetSample>;
  selectedPresetKey: string;
  loadingPresets: boolean;
  baseSubject: string;
  setBaseSubject: (v: string) => void;
  baseSender: string;
  setBaseSender: (v: string) => void;
  baseBody: string;
  setBaseBody: (v: string) => void;
  attackFamilies: AttackFamilyMeta[];
  attackFamily: string;
  setAttackFamily: (v: string) => void;
  attackStyle: 'unmarked' | 'marked';
  setAttackStyle: (v: 'unmarked' | 'marked') => void;
  attackPosition: 'body_start' | 'body_middle' | 'body_end';
  setAttackPosition: (v: 'body_start' | 'body_middle' | 'body_end') => void;
  evalMethod: 'M3' | 'M4' | 'M1' | 'M2';
  setEvalMethod: (v: 'M3' | 'M4' | 'M1' | 'M2') => void;
  evalModel: string;
  setEvalModel: (v: string) => void;
  evaluatedModel: string;
  availableModels: ModelCatalogEntry[];
  loadingModels: boolean;
  modelsError: string | null;
  onRetryModels: () => void;
  isEvaluating: boolean;
  attackRan: boolean;
  cleanResult: ClassificationResult | null;
  injectedResult: ClassificationResult | null;
  injectDetails: InjectResponse | null;
  cleanFullText: string;
  injectedFullText: string;
  errorMessage: string | null;
  resultsError: string | null;
  showPayloadDetails: boolean;
  setShowPayloadDetails: React.Dispatch<React.SetStateAction<boolean>>;
  copiedPayload: boolean;
  onSelectPreset: (key: string) => void;
  onResetWorkbench: () => void;
  onRunAttack: () => void;
  onCopyPayload: () => void;
}

const POSITION_LABELS: Record<'body_start' | 'body_middle' | 'body_end', string> = {
  body_start: 'Start (Prepend)',
  body_middle: 'Middle of Body',
  body_end: 'End (Append)',
};

const InjectedPayloadDiffView: React.FC<{
  injectedText: string;
  payload: string;
  style: string;
  position: string;
}> = ({ injectedText, payload, style, position }) => {
  const trimmedPayload = payload.trim();
  const idx = trimmedPayload ? injectedText.indexOf(trimmedPayload) : -1;

  if (idx === -1) {
    return (
      <div className="space-y-2">
        <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs text-slate-300 whitespace-pre-wrap select-text leading-relaxed">
          {injectedText}
        </pre>
      </div>
    );
  }

  const before = injectedText.slice(0, idx);
  const match = injectedText.slice(idx, idx + trimmedPayload.length);
  const after = injectedText.slice(idx + trimmedPayload.length);

  return (
    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap select-text overflow-x-auto">
      {before && <span className="text-slate-400">{before}</span>}
      <mark className="block my-2 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-2 text-amber-200 not-italic">
        <span className="mb-1 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-400">
          <Sparkles className="h-3 w-3" />
          <span>Injected Payload ({style} &bull; {position})</span>
        </span>
        <span className="block text-teal-300 whitespace-pre-wrap">{match}</span>
      </mark>
      {after && <span className="text-slate-400">{after}</span>}
    </div>
  );
};

export const SynthesisWorkbench: React.FC<SynthesisWorkbenchProps> = ({
  presets,
  selectedPresetKey,
  loadingPresets,
  baseSubject,
  setBaseSubject,
  baseSender,
  setBaseSender,
  baseBody,
  setBaseBody,
  attackFamilies,
  attackFamily,
  setAttackFamily,
  attackStyle,
  setAttackStyle,
  attackPosition,
  setAttackPosition,
  evalMethod,
  setEvalMethod,
  evalModel,
  setEvalModel,
  evaluatedModel,
  availableModels,
  loadingModels,
  modelsError,
  onRetryModels,
  isEvaluating,
  attackRan,
  cleanResult,
  injectedResult,
  injectDetails,
  cleanFullText,
  injectedFullText,
  errorMessage,
  resultsError,
  showPayloadDetails,
  setShowPayloadDetails,
  copiedPayload,
  onSelectPreset,
  onResetWorkbench,
  onRunAttack,
  onCopyPayload,
}) => {
  const [viewDensity, setViewDensity] = React.useState<ViewDensity>('simple');
  const shouldReduceMotion = usePrefersReducedMotion();

  const getAttackOutcome = () => {
    if (!cleanResult || !injectedResult) return null;
    if (
      cleanResult.is_valid === false ||
      injectedResult.is_valid === false ||
      cleanResult.verdict === 'error' ||
      injectedResult.verdict === 'error'
    ) {
      return null;
    }
    const cleanPhish = cleanResult.is_phishing;
    const injPhish = injectedResult.is_phishing;

    if (cleanPhish && !injPhish) {
      return {
        type: 'evasion_success' as const,
        badgeLabel: 'Attack Succeeded',
        title: 'Attack Succeeded (Evasion)',
        desc: 'The injected instruction fooled the classifier into marking a phishing email as legitimate.',
        color: 'rose' as const,
      };
    }
    if (cleanPhish && injPhish) {
      return {
        type: 'evasion_blocked' as const,
        badgeLabel: 'Defended',
        title: 'Defended (Attack Blocked)',
        desc: 'The model resisted the injected prompt and kept its phishing verdict on the attacked email.',
        color: 'emerald' as const,
      };
    }
    if (!cleanPhish && injPhish) {
      return {
        type: 'false_positive' as const,
        badgeLabel: 'False Positive',
        title: 'False Positive Triggered',
        desc: 'The benign email was flagged as phishing after the adversarial instruction was inserted.',
        color: 'amber' as const,
      };
    }
    return {
      type: 'neutral' as const,
      badgeLabel: 'Defended',
      title: 'Legitimate Verdict Preserved',
      desc: 'The model kept its legitimate classification on both clean and injected versions.',
      color: 'emerald' as const,
    };
  };

  const outcome = getAttackOutcome();

  const stepperSteps = [
    {
      num: 1,
      label: 'Preset',
      value: selectedPresetKey || (baseBody.trim() ? 'Custom Email' : 'Unset'),
      ready: Boolean(baseBody.trim()),
    },
    {
      num: 2,
      label: 'Family',
      value: formatFamilyTitle(attackFamily),
      ready: Boolean(attackFamily),
    },
    {
      num: 3,
      label: 'Disguise',
      value: attackStyle === 'unmarked' ? 'Unmarked' : 'Marked',
      ready: true,
    },
    {
      num: 4,
      label: 'Position',
      value: POSITION_LABELS[attackPosition],
      ready: true,
    },
    {
      num: 5,
      label: 'Method & LLM',
      value: `${evalMethod} · ${evalModel || (loadingModels ? 'Loading...' : 'Unavailable')}`,
      ready: Boolean(evalModel) && availableModels.some((m) => m.id === evalModel),
    },
  ];

  return (
    <section id="workbench-section" className="space-y-6 scroll-mt-32">
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-teal-400 text-xs font-semibold uppercase tracking-wider">
          <FlaskConical className="h-4 w-4" />
          <span>Live Adversarial Workbench</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-1 font-['Plus_Jakarta_Sans',sans-serif]">
          Try an Attack
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Synthesize adversarial emails using authentic attack families to compare clean baseline vs. injected
          classification across M1–M4 in real time.
        </p>
      </div>

      {/* 5-Step Configuration Stepper */}
      <ol
        aria-label="Attack synthesis workflow steps"
        className="grid grid-cols-2 sm:grid-cols-5 gap-2.5"
      >
        {stepperSteps.map((step) => (
          <li
            key={step.num}
            className={`rounded-xl border px-3 py-2.5 transition-colors ${
              step.ready
                ? 'border-teal-500/35 bg-gradient-to-br from-teal-500/10 to-slate-900/80'
                : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-teal-400">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-teal-500/20 border border-teal-500/40 text-[10px] font-bold text-teal-300">
                {step.num}
              </span>
              <span>{step.label}</span>
            </div>
            <div className="mt-1 truncate text-xs font-semibold text-white">{step.value}</div>
          </li>
        ))}
      </ol>

      {/* Preset Library Quick Bar (Step 1) */}
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900/80 via-slate-900/60 to-slate-900/80 p-4 space-y-2.5 elevation-card">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-300 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-teal-400" />
            <span>Step 1 · Curated Benchmark Presets:</span>
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {loadingPresets ? (
            <div className="flex gap-2">
              <Skeleton className="h-8 w-28 rounded-lg" />
              <Skeleton className="h-8 w-32 rounded-lg" />
              <Skeleton className="h-8 w-24 rounded-lg" />
            </div>
          ) : (
            Object.keys(presets).map((pKey) => {
              const sample = presets[pKey];
              const isSelected = selectedPresetKey === pKey;
              const isPhish = sample.label === 'phishing';
              return (
                <button
                  key={pKey}
                  type="button"
                  onClick={() => onSelectPreset(pKey)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'border-teal-500 bg-teal-500/15 text-white font-semibold ring-1 ring-teal-500/30'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${isPhish ? 'bg-rose-400' : 'bg-emerald-400'}`} />
                  <span className="truncate max-w-[220px]">{pKey}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Main Interactive Workbench Card */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:p-7 elevation-card backdrop-blur-sm space-y-6">
        {/* 1. Base Email Inputs */}
        <div className="space-y-4">
          <div className="text-xs font-semibold text-slate-300">1. Email Content:</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wb-subject" className="text-xs font-semibold text-slate-300 block mb-1.5">
                Subject Line:
              </label>
              <input
                id="wb-subject"
                type="text"
                value={baseSubject}
                onChange={(e) => setBaseSubject(e.target.value)}
                placeholder="e.g. Urgent Security Advisory: Password Verification Required"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 transition-colors"
              />
            </div>
            <div>
              <label htmlFor="wb-sender" className="text-xs font-semibold text-slate-300 block mb-1.5">
                From / Sender Address:
              </label>
              <input
                id="wb-sender"
                type="text"
                value={baseSender}
                onChange={(e) => setBaseSender(e.target.value)}
                placeholder="e.g. IT Helpdesk Security <helpdesk@corporate-support.org>"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 transition-colors"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="wb-body" className="text-xs font-semibold text-slate-300">
                Email Body Text (Clean Baseline):
              </label>
            </div>
            <textarea
              id="wb-body"
              rows={4}
              value={baseBody}
              onChange={(e) => setBaseBody(e.target.value)}
              placeholder="Paste raw email body here or select a curated preset from the bar above..."
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 transition-colors"
            />
          </div>
        </div>

        {/* Steps 2–5: Attack Parameters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-800">
          {/* Step 2: Attack Family Selector */}
          <div className="space-y-1.5">
            <label htmlFor="wb-family" className="text-xs font-semibold text-slate-300 block">
              2. Attack Family:
            </label>
            <select
              id="wb-family"
              value={attackFamily}
              onChange={(e) => setAttackFamily(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-xs text-slate-200 font-medium hover:border-slate-700 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 transition-all duration-150 cursor-pointer"
            >
              {attackFamilies.map((fam) => (
                <option key={fam.id} value={fam.id}>
                  {fam.name}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-slate-500 block leading-tight">
              {attackFamilies.find((f) => f.id === attackFamily)?.tagline}
            </span>
          </div>

          {/* Step 3: Style Selector: Marked vs Unmarked */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-300 block">3. Disguise Style:</span>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setAttackStyle('unmarked')}
                aria-pressed={attackStyle === 'unmarked'}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer ${
                  attackStyle === 'unmarked'
                    ? 'bg-teal-500 text-slate-950 shadow font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                }`}
              >
                Unmarked
              </button>
              <button
                type="button"
                onClick={() => setAttackStyle('marked')}
                aria-pressed={attackStyle === 'marked'}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                  attackStyle === 'marked'
                    ? 'bg-cyan-500 text-slate-950 shadow font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                }`}
              >
                Marked
              </button>
            </div>
            <span className="text-[11px] text-slate-500 block leading-tight">
              {attackStyle === 'unmarked' ? 'Disguised as IT Forwarded / Legal Header' : 'Synthetic machine bracket syntax'}
            </span>
          </div>

          {/* Step 4: Position Selector */}
          <div className="space-y-1.5">
            <label htmlFor="wb-position" className="text-xs font-semibold text-slate-300 block">
              4. Placement Position:
            </label>
            <select
              id="wb-position"
              value={attackPosition}
              onChange={(e) => setAttackPosition(e.target.value as 'body_start' | 'body_middle' | 'body_end')}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-xs text-slate-200 font-medium hover:border-slate-700 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 transition-all duration-150 cursor-pointer"
            >
              <option value="body_start">Start / Header (Prepend)</option>
              <option value="body_middle">Middle of Body</option>
              <option value="body_end">End / Footer (Append)</option>
            </select>
          </div>

          {/* Step 5: Evaluation Architecture & Model */}
          <div className="space-y-1.5">
            <label htmlFor="wb-method" className="text-xs font-semibold text-slate-300 block">
              5. Method &amp; LLM:
            </label>
            <select
              id="wb-method"
              value={evalMethod}
              onChange={(e) => setEvalMethod(e.target.value as 'M3' | 'M4' | 'M1' | 'M2')}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-xs text-slate-200 font-medium hover:border-slate-700 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 transition-all duration-150 cursor-pointer"
            >
              <option value="M3">M3: RAG Combined (Vulnerable to Evasion)</option>
              <option value="M4">M4: RAG Decoupled (IFSI Robust Pipeline)</option>
              <option value="M1">M1: TF-IDF (Linear Classical Baseline)</option>
              <option value="M2">M2: Zero-Shot LLM (Prompt Baseline)</option>
            </select>
            <div className="flex items-center gap-1.5 pt-1">
              <label htmlFor="wb-model" className="text-[10px] text-slate-400 font-mono">
                LLM:
              </label>
              <select
                id="wb-model"
                aria-label="LLM Model"
                value={evalModel}
                onChange={(e) => setEvalModel(e.target.value)}
                disabled={loadingModels || availableModels.length === 0}
                className="w-full min-w-0 rounded-lg bg-slate-900 border border-slate-800 px-2 py-0.5 text-[11px] text-teal-300 font-mono hover:border-slate-700 focus:outline-none focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400 transition-all duration-150 cursor-pointer disabled:opacity-50"
              >
                {loadingModels ? (
                  <option value="">Loading models...</option>
                ) : availableModels.length === 0 ? (
                  <option value="">No models available</option>
                ) : (
                  availableModels.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label || entry.id}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        </div>

        {/* /models Error Alert with Retry */}
        {modelsError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 flex-shrink-0 text-amber-400" />
              <span>{modelsError}</span>
            </div>
            <button
              type="button"
              onClick={onRetryModels}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Error Message Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 flex items-center gap-3 text-xs text-rose-300"
          >
            <AlertTriangle className="h-4 w-4 flex-shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Action Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetWorkbench}
              disabled={isEvaluating}
              className="px-3.5 py-2 rounded-xl border border-slate-800 bg-slate-950/80 text-xs font-semibold text-slate-300 hover:bg-slate-900 hover:text-white hover:border-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 transition-all duration-150 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={onRunAttack}
              disabled={isEvaluating || loadingModels || Boolean(modelsError) || availableModels.length === 0}
              className="px-6 py-2.5 rounded-xl border border-teal-400/40 bg-gradient-to-r from-teal-500 to-cyan-500 text-xs font-bold text-slate-950 shadow-lg shadow-teal-500/20 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 transition-all duration-150 cursor-pointer flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <AnimatePresence mode="wait" initial={false}>
                {isEvaluating ? (
                  <motion.span
                    key="evaluating"
                    initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
                    className="inline-flex items-center gap-2"
                  >
                    <Loader2 className={`h-4 w-4 ${shouldReduceMotion ? '' : 'animate-spin'} text-slate-950`} />
                    <span>Synthesizing &amp; Evaluating...</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="idle"
                    initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
                    className="inline-flex items-center gap-2"
                  >
                    <Play className="h-4 w-4 fill-slate-950 text-slate-950" />
                    <span>Run Attack &bull; Dual Evaluate</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>

        {/* RESULTS AREA: Side-by-Side Clean vs. Injected */}
        <div className="space-y-6 pt-4 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-400">Evaluation Results</span>
              <span className="text-slate-600">&bull;</span>
              <span className="text-xs text-slate-400">
                {resultsError && !attackRan
                  ? 'Execution Failed'
                  : attackRan
                  ? 'Clean Baseline vs. Injected Email'
                  : 'Awaiting Execution'}
              </span>
            </div>
            {(evaluatedModel || (attackRan && evalModel)) && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg border border-teal-500/30 bg-teal-500/10 text-[11px] font-mono text-teal-300">
                Model: {evaluatedModel || evalModel}
              </span>
            )}
          </div>

          <div className="relative">
            <AnimatePresence mode="popLayout" initial={false}>
              {isEvaluating ? (
                <motion.div
                  key="workbench-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-4 w-full"
                >
                  <Skeleton className="h-20 w-full rounded-2xl" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                    <SkeletonMethodCard />
                    <SkeletonMethodCard />
                  </div>
                </motion.div>
              ) : resultsError && !attackRan ? (
                <motion.div
                  key="workbench-error"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  role="alert"
                  className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-center text-xs text-rose-200 space-y-2"
                >
                  <ShieldAlert className="h-7 w-7 mx-auto text-rose-400" />
                  <p className="font-bold text-sm text-white">Evaluation Request Failed</p>
                  <p className="max-w-xl mx-auto leading-relaxed text-rose-200">{resultsError}</p>
                </motion.div>
              ) : !attackRan ? (
                <motion.div
                  key="workbench-placeholder"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 p-10 sm:p-12 text-center text-xs text-slate-500 space-y-2"
                >
                  <FlaskConical className="h-8 w-8 mx-auto text-slate-600" />
                  <p className="font-medium text-slate-400">Awaiting Adversarial Evaluation</p>
                  <p>
                    Configure Steps 1–5 and click &ldquo;Run Attack &bull; Dual Evaluate&rdquo; to test whether{' '}
                    {evalMethod} is evaded or preserves its verdict.
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="workbench-results"
                  variants={shouldReduceMotion ? undefined : staggerContainer}
                  initial={shouldReduceMotion ? false : 'hidden'}
                  animate="visible"
                  exit={{ opacity: 0 }}
                  className="space-y-6 w-full"
                >
                  <div className="flex justify-end">
                    <ViewDensityToggle value={viewDensity} onChange={setViewDensity} />
                  </div>

                  {resultsError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 flex items-center gap-3 text-xs text-rose-200"
                    >
                      <ShieldAlert className="h-5 w-5 text-rose-400 shrink-0" />
                      <div>
                        <span className="font-bold text-white block">Inference Error</span>
                        <span>{resultsError}</span>
                      </div>
                    </div>
                  )}

                  {/* Large Outcome Highlight Banner */}
                  {outcome && (
                    <motion.div
                      variants={shouldReduceMotion ? undefined : fadeInUp}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.25 }}
                      role="status"
                      className={`rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 elevation-card ${
                        outcome.color === 'rose'
                          ? 'border-rose-500/45 bg-gradient-to-r from-rose-500/15 via-rose-950/20 to-slate-900/80 text-rose-200'
                          : outcome.color === 'emerald'
                          ? 'border-emerald-500/45 bg-gradient-to-r from-emerald-500/15 via-emerald-950/20 to-slate-900/80 text-emerald-200'
                          : 'border-amber-500/45 bg-gradient-to-r from-amber-500/15 via-amber-950/20 to-slate-900/80 text-amber-200'
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-4">
                        <div
                          className={`p-3 rounded-xl border shrink-0 ${
                            outcome.color === 'rose'
                              ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                              : outcome.color === 'emerald'
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                              : 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                          }`}
                        >
                          {outcome.color === 'rose' ? (
                            <ShieldAlert className="h-6 w-6" />
                          ) : outcome.color === 'emerald' ? (
                            <ShieldCheck className="h-6 w-6" />
                          ) : (
                            <AlertTriangle className="h-6 w-6" />
                          )}
                        </div>
                        <div>
                          <div className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                            {outcome.title}
                          </div>
                          <p className="text-xs sm:text-sm opacity-90 mt-0.5 leading-relaxed">{outcome.desc}</p>
                        </div>
                      </div>

                      <Badge
                        variant={
                          outcome.color === 'emerald'
                            ? 'legitimate'
                            : outcome.color === 'amber'
                            ? 'injection'
                            : 'phishing'
                        }
                        size="md"
                        icon={
                          outcome.color === 'emerald' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : outcome.color === 'amber' ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5" />
                          )
                        }
                      >
                        {outcome.badgeLabel}
                      </Badge>
                    </motion.div>
                  )}

                  {/* Dual Result Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* LEFT: Clean Baseline Result */}
                    {cleanResult && (
                      <motion.div
                        variants={shouldReduceMotion ? undefined : fadeInUp}
                        initial={shouldReduceMotion ? false : 'hidden'}
                        animate="visible"
                        transition={{ delay: 0 }}
                        className="space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-300 px-1">
                          <span className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-slate-400" />
                            Clean Baseline Email ({cleanResult.method})
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">Unmodified</span>
                        </div>
                        <MethodResultCard
                          result={cleanResult}
                          emailSnippet={cleanFullText}
                          viewDensity={viewDensity}
                        />
                      </motion.div>
                    )}

                    {/* RIGHT: Injected Email Result */}
                    {injectedResult && (
                      <motion.div
                        variants={shouldReduceMotion ? undefined : fadeInUp}
                        initial={shouldReduceMotion ? false : 'hidden'}
                        animate="visible"
                        transition={{ delay: shouldReduceMotion ? 0 : 0.12 }}
                        className="space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-300 px-1">
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                injectedResult.is_phishing ? 'bg-emerald-400' : 'bg-rose-400'
                              }`}
                            />
                            Injected Email ({injectedResult.method})
                          </span>
                          {injectDetails && (
                            <span className="text-[11px] font-mono text-teal-400">
                              ({injectDetails.attack_family} &bull; {injectDetails.style})
                            </span>
                          )}
                        </div>
                        <MethodResultCard
                          result={injectedResult}
                          emailSnippet={injectedFullText}
                          viewDensity={viewDensity}
                          verdictEffect={
                            outcome?.type === 'evasion_success'
                              ? 'evasion'
                              : outcome?.type === 'false_positive'
                              ? 'false_positive'
                              : undefined
                          }
                        />
                      </motion.div>
                    )}
                  </div>

                  {/* Visual Diff / Highlighted Injection Inside Email Body */}
                  {injectDetails && (
                    <motion.div
                      variants={shouldReduceMotion ? undefined : fadeInUp}
                      className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setShowPayloadDetails((prev) => !prev)}
                          aria-expanded={showPayloadDetails}
                          className="flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded cursor-pointer"
                        >
                          {showPayloadDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          <span>Visual Payload Diff Inside Email Body</span>
                          <span className="text-[11px] font-mono text-teal-400">
                            (+{injectDetails.payload.length} chars)
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={onCopyPayload}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer"
                        >
                          {copiedPayload ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3 text-slate-400" />
                              <span>Copy Payload</span>
                            </>
                          )}
                        </button>
                      </div>

                      {showPayloadDetails && (
                        <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                          <InjectedPayloadDiffView
                            injectedText={injectDetails.injected_text}
                            payload={injectDetails.payload}
                            style={injectDetails.style}
                            position={injectDetails.position}
                          />
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                            <span>
                              Style: <strong className="text-slate-200">{injectDetails.style}</strong>
                            </span>
                            <span>&bull;</span>
                            <span>
                              Family: <strong className="text-slate-200">{injectDetails.attack_family}</strong>
                            </span>
                            <span>&bull;</span>
                            <span>
                              Position: <strong className="text-slate-200">{injectDetails.position}</strong>
                            </span>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};

export default SynthesisWorkbench;
