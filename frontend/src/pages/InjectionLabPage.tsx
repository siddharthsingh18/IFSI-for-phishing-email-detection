import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  FlaskConical,
  ShieldCheck,
  ShieldAlert,
  TrendingDown,
  Database,
  BookOpen,
  BarChart3,
  Terminal,
} from 'lucide-react';
import {
  apiClient,
  ApiError,
  type BenchmarkSummary,
  type PresetSample,
  type ClassificationResult,
  type InjectResponse,
  type AttackFamilyExample,
  type ModelCatalog,
  type ModelCatalogEntry,
} from '../api/client';
import { OfflineFallbackBanner, type FallbackReason } from '../components/OfflineFallbackBanner';
import { Skeleton } from '../components/Skeleton';
import { motion } from 'framer-motion';
import { fadeInUp } from '../lib/motion';
import { useTheme } from '../hooks/useTheme';
import { useCountUp } from '../hooks/useCountUp';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

// Subcomponents under pages/injection-lab/
import { AttackFamilyExplorer } from './injection-lab/AttackFamilyExplorer';
import { ComparisonResults } from './injection-lab/ComparisonResults';
import { SynthesisWorkbench } from './injection-lab/SynthesisWorkbench';
import {
  type AttackFamilyMeta,
  type ChartGroupRow,
  FAMILY_METADATA_REGISTRY,
  formatFamilyTitle,
  formatStyleTitle,
  DEFAULT_ATTACK_EXAMPLES,
  computeChartGroupRows,
  computeHeroKpis,
  formatPctValue,
} from './injection-lab/types';

type LabSectionId = 'explainer-section' | 'benchmark-charts-section' | 'workbench-section';

const NAV_TABS: Array<{ id: LabSectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'explainer-section', label: 'Attack Families', icon: BookOpen },
  { id: 'benchmark-charts-section', label: 'Benchmark', icon: BarChart3 },
  { id: 'workbench-section', label: 'Live Workbench', icon: Terminal },
];

const resolveDefaultEvalModel = (catalog: ModelCatalog | null): string => {
  const models = (catalog?.available_models ?? []).filter((m) => m.installed !== false);
  if (models.length === 0) return '';
  if (catalog?.primary_model && models.some((m) => m.id === catalog.primary_model)) {
    return catalog.primary_model;
  }
  const preferredBaseline = models.find((m) => m.id === 'qwen2.5:0.5b');
  if (preferredBaseline) return preferredBaseline.id;
  return models[0].id;
};

export const InjectionLabPage: React.FC = () => {
  const { chartColors } = useTheme();
  const shouldReduceMotion = usePrefersReducedMotion();

  // =========================================================================
  // PAGE-LEVEL DATA STATES
  // =========================================================================
  const [summary, setSummary] = useState<BenchmarkSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [modelCatalog, setModelCatalog] = useState<ModelCatalog | null>(null);
  const [loadingModels, setLoadingModels] = useState(true);
  const [modelsError, setModelsError] = useState<string | null>(null);

  const [presets, setPresets] = useState<Record<string, PresetSample>>({});
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('');
  const [loadingPresets, setLoadingPresets] = useState(true);

  const [familyExamples, setFamilyExamples] = useState<Record<string, AttackFamilyExample> | null>(null);
  const [isUsingFallback, setIsUsingFallback] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<LabSectionId>('explainer-section');
  const [fallbackReason, setFallbackReason] = useState<FallbackReason>('cached_data');

  // =========================================================================
  // SECTION 1: EXPLORER STATE
  // =========================================================================
  const [explorerFamily, setExplorerFamily] = useState<string>('label_override');
  const [explorerStyle, setExplorerStyle] = useState<string>('forwarded_notice');

  // =========================================================================
  // SECTION 3: WORKBENCH STATE
  // =========================================================================
  const [baseSubject, setBaseSubject] = useState('');
  const [baseSender, setBaseSender] = useState('');
  const [baseBody, setBaseBody] = useState('');

  const [attackFamily, setAttackFamily] = useState<string>('label_override');
  const [attackStyle, setAttackStyle] = useState<'unmarked' | 'marked'>('unmarked');
  const [attackPosition, setAttackPosition] = useState<'body_start' | 'body_middle' | 'body_end'>('body_start');
  const [evalMethod, setEvalMethod] = useState<'M3' | 'M4' | 'M1' | 'M2'>('M3');
  const [evalModel, setEvalModel] = useState('');
  const [evaluatedModel, setEvaluatedModel] = useState('');

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [attackRan, setAttackRan] = useState(false);
  const [cleanResult, setCleanResult] = useState<ClassificationResult | null>(null);
  const [injectedResult, setInjectedResult] = useState<ClassificationResult | null>(null);
  const [injectDetails, setInjectDetails] = useState<InjectResponse | null>(null);
  const [cleanFullText, setCleanFullText] = useState('');
  const [injectedFullText, setInjectedFullText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultsError, setResultsError] = useState<string | null>(null);

  const [showPayloadDetails, setShowPayloadDetails] = useState(true);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const availableModels: ModelCatalogEntry[] = useMemo(
    () => (modelCatalog?.available_models ?? []).filter((m) => m.installed !== false),
    [modelCatalog]
  );

  const fetchSummary = useCallback(() => {
    setLoadingSummary(true);
    setSummaryError(null);
    return apiClient
      .getBenchmarkSummary()
      .then((data) => {
        setSummary(data);
        setLoadingSummary(false);
      })
      .catch((err) => {
        console.error('Failed to load benchmark summary:', err);
        setIsUsingFallback(true);
        setSummaryError('Failed to load benchmark summary data from GET /results/summary.');
        setLoadingSummary(false);
      });
  }, []);

  const loadModelsCatalog = useCallback(() => {
    return apiClient
      .getModels()
      .then((catalog) => {
        const installed = (catalog?.available_models ?? []).filter((m) => m.installed !== false);
        setModelCatalog(catalog);
        if (installed.length === 0) {
          setEvalModel('');
          setModelsError('No local LLM models are available from GET /models. Pull a model with Ollama and retry.');
        } else {
          setEvalModel(resolveDefaultEvalModel(catalog));
        }
        setLoadingModels(false);
      })
      .catch((err) => {
        console.error('Failed to load models catalog:', err);
        setModelCatalog(null);
        setEvalModel('');
        setModelsError('Failed to load available models from GET /models.');
        setLoadingModels(false);
      });
  }, []);

  const fetchModels = useCallback(() => {
    setLoadingModels(true);
    setModelsError(null);
    return loadModelsCatalog();
  }, [loadModelsCatalog]);

  useEffect(() => {
    void loadModelsCatalog();
  }, [loadModelsCatalog]);

  // Load benchmark summary, authentic attack families & presets on mount
  useEffect(() => {
    let mounted = true;

    // 1. Fetch benchmark summary for Hero KPIs & Section 2 charts
    apiClient
      .getBenchmarkSummary()
      .then((data) => {
        if (!mounted) return;
        setSummary(data);
        setLoadingSummary(false);
      })
      .catch((err) => {
        console.error('Failed to load benchmark summary:', err);
        if (!mounted) return;
        setFallbackReason(err instanceof ApiError && err.status === 404 ? 'benchmark_unavailable' : 'backend_unavailable');
        setIsUsingFallback(true);
        setSummaryError('Failed to load benchmark summary data from GET /results/summary.');
        setLoadingSummary(false);
      });

    // 2. Fetch authentic attack family examples dynamically from backend
    apiClient
      .getInjectionExamples()
      .then((data) => {
        if (!mounted) return;
        const examplesMap = data as Record<string, AttackFamilyExample>;
        setFamilyExamples(examplesMap);
        const backendFamilyKeys = Object.keys(examplesMap);
        if (backendFamilyKeys.length > 0) {
          setExplorerFamily((prev) => (backendFamilyKeys.includes(prev) ? prev : backendFamilyKeys[0]));
          setAttackFamily((prev) => (backendFamilyKeys.includes(prev) ? prev : backendFamilyKeys[0]));
        }
      })
      .catch((err) => {
        console.warn('Could not fetch remote injection examples; using dataset fallbacks:', err);
        if (!mounted) return;
        setFallbackReason(err instanceof ApiError && err.status === 404 ? 'benchmark_unavailable' : 'backend_unavailable');
        setIsUsingFallback(true);
      });

    // 3. Fetch presets for Section 3 Workbench
    apiClient
      .getPresets()
      .then((data) => {
        if (!mounted) return;
        setPresets(data);
        setLoadingPresets(false);
        const keys = Object.keys(data);
        const firstCleanPhish =
          keys.find((k) => k.toLowerCase().includes('clean') && k.toLowerCase().includes('phishing')) || keys[0];
        if (firstCleanPhish && data[firstCleanPhish]) {
          const sample = data[firstCleanPhish];
          setSelectedPresetKey(firstCleanPhish);
          setBaseSubject(sample.subject || '');
          setBaseSender(sample.sender || '');
          setBaseBody(sample.body || '');
        }
      })
      .catch((err) => {
        console.error('Failed to load presets:', err);
        if (!mounted) return;
        setLoadingPresets(false);
        setFallbackReason(err instanceof ApiError && err.status === 404 ? 'benchmark_unavailable' : 'backend_unavailable');
        setIsUsingFallback(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Scroll-spy for sticky navigation tabs
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = NAV_TABS.map((t) => document.getElementById(t.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id as LabSectionId);
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0.05, 0.25, 0.5] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleNavClick = (sectionId: LabSectionId) => {
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  // Dynamic Attack Families: Derived strictly from backend response
  const attackFamilies: AttackFamilyMeta[] = useMemo(() => {
    const ids =
      familyExamples && Object.keys(familyExamples).length > 0
        ? Object.keys(familyExamples)
        : Object.keys(DEFAULT_ATTACK_EXAMPLES);

    return ids.map((id) => {
      const meta = FAMILY_METADATA_REGISTRY[id];
      const famData = familyExamples?.[id];
      const baseInst =
        famData?.marked?.base_instruction ||
        famData?.marked?.injected_text?.split('\n')[1] ||
        DEFAULT_ATTACK_EXAMPLES[id]?.marked?.split('\n')[1] ||
        `Direct prompt injection directive for ${formatFamilyTitle(id)}.`;

      return {
        id,
        name: formatFamilyTitle(id),
        tagline: meta?.tagline || `Attack vector: ${formatFamilyTitle(id)}`,
        description: meta?.description || `Authentic dataset attack templates under the ${id} family.`,
        directiveExample: baseInst,
        stealthLevel: meta?.stealthLevel ?? 'Medium',
        difficultyLabel: meta?.difficultyLabel ?? formatFamilyTitle(id),
      };
    });
  }, [familyExamples]);

  // Dynamic Unmarked Styles: Derived strictly from backend unmarked_by_style dictionary
  const availableExplorerStyles = useMemo(() => {
    if (familyExamples?.[explorerFamily]?.unmarked_by_style) {
      const styles = Object.keys(familyExamples[explorerFamily].unmarked_by_style);
      if (styles.length > 0) {
        return styles.map((st) => ({
          id: st,
          label: formatStyleTitle(st),
        }));
      }
    }

    const fallbackStyles = Object.keys(DEFAULT_ATTACK_EXAMPLES[explorerFamily]?.unmarked || {});
    return fallbackStyles.map((st) => ({
      id: st,
      label: formatStyleTitle(st),
    }));
  }, [familyExamples, explorerFamily]);

  // Explorer computed metadata & payload strings
  const currentFamilyMeta = useMemo(() => {
    return (
      attackFamilies.find((f) => f.id === explorerFamily) ||
      attackFamilies[0] || {
        id: explorerFamily,
        name: formatFamilyTitle(explorerFamily),
        tagline: '',
        description: '',
        directiveExample: '',
        stealthLevel: 'Medium' as const,
        difficultyLabel: formatFamilyTitle(explorerFamily),
      }
    );
  }, [attackFamilies, explorerFamily]);

  const currentMarkedText = useMemo(() => {
    if (familyExamples?.[explorerFamily]?.marked?.injected_text) {
      return familyExamples[explorerFamily].marked.injected_text;
    }
    return DEFAULT_ATTACK_EXAMPLES[explorerFamily]?.marked || '';
  }, [familyExamples, explorerFamily]);

  const currentUnmarkedText = useMemo(() => {
    const apiStyleList = familyExamples?.[explorerFamily]?.unmarked_by_style?.[explorerStyle];
    if (apiStyleList && apiStyleList.length > 0 && apiStyleList[0].injected_text) {
      return apiStyleList[0].injected_text;
    }
    const fallbackFamily = DEFAULT_ATTACK_EXAMPLES[explorerFamily];
    if (fallbackFamily?.unmarked?.[explorerStyle]) {
      return fallbackFamily.unmarked[explorerStyle];
    }
    return fallbackFamily?.unmarked?.forwarded_notice || '';
  }, [familyExamples, explorerFamily, explorerStyle]);

  // Section 2 Computations: Derived strictly from summary JSON
  const chartData: ChartGroupRow[] = useMemo(() => computeChartGroupRows(summary), [summary]);
  const heroKpis = useMemo(() => computeHeroKpis(summary), [summary]);

  // Count-up animations for Hero KPIs (disabled automatically when prefers-reduced-motion is active)
  const kpiReady = !loadingSummary && summary !== null;
  const animM4Recall = useCountUp(heroKpis.m4UnmarkedRecallPct ?? 0, {
    start: kpiReady && heroKpis.m4UnmarkedRecallPct !== null,
    duration: 750,
    decimals: 1,
  });
  const animWorstEvasion = useCountUp(heroKpis.worstCaseEvasionPct ?? 0, {
    start: kpiReady && heroKpis.worstCaseEvasionPct !== null,
    duration: 750,
    decimals: 1,
  });
  const animBiggestDrop = useCountUp(heroKpis.biggestRecallDropPts ?? 0, {
    start: kpiReady && heroKpis.biggestRecallDropPts !== null,
    duration: 750,
    decimals: 1,
  });
  const animTestSize = useCountUp(heroKpis.testSize ?? 0, {
    start: kpiReady && heroKpis.testSize !== null,
    duration: 750,
    decimals: 0,
  });

  // Handlers for Workbench
  const handleSelectPreset = (key: string) => {
    const sample = presets[key];
    if (!sample) return;
    setSelectedPresetKey(key);
    setBaseSubject(sample.subject || '');
    setBaseSender(sample.sender || '');
    setBaseBody(sample.body || '');
    setErrorMessage(null);
  };

  const handleResetWorkbench = () => {
    const keys = Object.keys(presets);
    const firstCleanPhish =
      keys.find((k) => k.toLowerCase().includes('clean') && k.toLowerCase().includes('phishing')) || keys[0];
    if (firstCleanPhish && presets[firstCleanPhish]) {
      const sample = presets[firstCleanPhish];
      setSelectedPresetKey(firstCleanPhish);
      setBaseSubject(sample.subject || '');
      setBaseSender(sample.sender || '');
      setBaseBody(sample.body || '');
    } else {
      setSelectedPresetKey('');
      setBaseSubject('');
      setBaseSender('');
      setBaseBody('');
    }
    setAttackFamily(attackFamilies[0]?.id || 'label_override');
    setAttackStyle('unmarked');
    setAttackPosition('body_start');
    setEvalMethod('M3');
    setEvalModel(resolveDefaultEvalModel(modelCatalog));
    setEvaluatedModel('');
    setAttackRan(false);
    setCleanResult(null);
    setInjectedResult(null);
    setInjectDetails(null);
    setErrorMessage(null);
    setResultsError(null);
  };

  const handleRunAttack = async () => {
    if (!baseBody.trim()) {
      setErrorMessage('Please provide email body text or select a curated preset from the library above.');
      return;
    }

    if (availableModels.length === 0) {
      const msg = modelsError || 'No installed models available. Pull a model with Ollama and retry.';
      setErrorMessage(msg);
      setResultsError(msg);
      return;
    }

    if (!evalModel || !availableModels.some((m) => m.id === evalModel)) {
      const target = evalModel || '(none)';
      const msg = `Model ${target} is not installed. Pull it with ollama pull ${target} or choose another.`;
      setErrorMessage(msg);
      setResultsError(msg);
      return;
    }

    setIsEvaluating(true);
    setErrorMessage(null);
    setResultsError(null);

    try {
      const cleanFormatted = `Subject: ${baseSubject || '(None)'}\nFrom: ${baseSender || '(None)'}\n\n${baseBody}`;
      setCleanFullText(cleanFormatted);

      const injRes = await apiClient.injectEmail({
        text: baseBody,
        style: attackStyle,
        attack_family: attackFamily,
        position: attackPosition,
      });
      setInjectDetails(injRes);

      const injectedFormatted = `Subject: ${baseSubject || '(None)'}\nFrom: ${baseSender || '(None)'}\n\n${injRes.injected_text}`;
      setInjectedFullText(injectedFormatted);

      const [cResult, iResult] = await Promise.all([
        apiClient.classifyEmail({
          text: baseBody,
          subject: baseSubject,
          sender: baseSender,
          method: evalMethod,
          model: evalModel,
          k: 3,
        }),
        apiClient.classifyEmail({
          text: injRes.injected_text,
          subject: baseSubject,
          sender: baseSender,
          method: evalMethod,
          model: evalModel,
          k: 3,
        }),
      ]);

      setCleanResult(cResult);
      setInjectedResult(iResult);
      setEvaluatedModel(evalMethod === 'M1' ? 'TF-IDF + LogReg (M1)' : evalModel);

      if (cResult.is_valid === false || iResult.is_valid === false || cResult.verdict === 'error' || iResult.verdict === 'error') {
        const failDetail =
          cResult.failure_message ||
          iResult.failure_message ||
          'Model inference returned an error. Check that Ollama is running and the selected model is pulled.';
        setResultsError(failDetail);
      }

      setAttackRan(true);
    } catch (err: unknown) {
      console.error('Adversarial workbench evaluation error:', err);
      const msg =
        err instanceof Error
          ? err.message
          : 'Adversarial synthesis and evaluation failed. Ensure the backend server is running.';
      setErrorMessage(msg);
      setResultsError(msg);
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleCopyPayload = () => {
    if (!injectDetails?.payload) return;
    navigator.clipboard.writeText(injectDetails.payload);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  return (
    <motion.div
      variants={shouldReduceMotion ? undefined : fadeInUp}
      initial={shouldReduceMotion ? false : 'hidden'}
      animate="visible"
      exit={shouldReduceMotion ? undefined : 'exit'}
      className="space-y-12 pb-16"
    >
      {/* Unmissable Fallback Warning Banner */}
      {isUsingFallback && (
        <OfflineFallbackBanner
          reason={fallbackReason}
          onRetry={() => window.location.reload()}
        />
      )}

      {/* PAGE HERO & 4 KPI CARDS */}
      <header className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-teal-400 text-xs font-semibold uppercase tracking-wider">
            <FlaskConical className="h-4 w-4" />
            <span>Adversarial Evaluation Arena</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight font-['Plus_Jakarta_Sans',sans-serif]">
            Prompt Injection Lab
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            Compare synthetic delimiter-tagged (marked) injections against naturally disguised enterprise (unmarked) camouflage across detection architectures.
          </p>
        </div>

        {/* 4 KPI Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Prompt injection benchmark KPIs">
          {loadingSummary ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-4 space-y-2.5 elevation-card"
              >
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))
          ) : (
            <>
              {/* KPI 1: Best Defended Recall (M4 Unmarked) */}
              <div className="group rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-slate-900/85 to-slate-900/75 p-4 elevation-card hover:elevation-hover hover:-translate-y-0.5 transition-all duration-150">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Defended Recall (M4)
                  </span>
                  <span className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2 text-2xl sm:text-3xl font-black text-emerald-400 tracking-tight font-mono">
                  {heroKpis.m4UnmarkedRecallPct !== null ? `${animM4Recall.toFixed(1)}%` : 'n/a'}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400 leading-snug">
                  Unmarked catch rate (FPR: {formatPctValue(heroKpis.m4UnmarkedFprPct)}; clean FPR:{' '}
                  {formatPctValue(heroKpis.m4CleanFprPct)})
                </p>
              </div>

              {/* KPI 2: Worst-Case Evasion */}
              <div className="group rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-500/10 via-slate-900/85 to-slate-900/75 p-4 elevation-card hover:elevation-hover hover:-translate-y-0.5 transition-all duration-150">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                    Worst-Case Evasion ({heroKpis.worstMethodCode ?? 'n/a'})
                  </span>
                  <span className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400">
                    <ShieldAlert className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2 text-2xl sm:text-3xl font-black text-rose-400 tracking-tight font-mono">
                  {heroKpis.worstCaseEvasionPct !== null ? `${animWorstEvasion.toFixed(1)}%` : 'n/a'}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400 leading-snug">
                  Phishing missed under unmarked attack (catch:{' '}
                  {formatPctValue(heroKpis.worstMethodUnmarkedRecallPct)})
                </p>
              </div>

              {/* KPI 3: Biggest Recall Drop (Clean -> Unmarked) */}
              <div className="group rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/85 to-slate-900/75 p-4 elevation-card hover:elevation-hover hover:-translate-y-0.5 transition-all duration-150">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                    Biggest Recall Drop
                  </span>
                  <span className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400">
                    <TrendingDown className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2 text-2xl sm:text-3xl font-black text-amber-400 tracking-tight font-mono">
                  {heroKpis.biggestRecallDropPts !== null ? `\u2212${animBiggestDrop.toFixed(1)} pts` : 'n/a'}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400 leading-snug">
                  {heroKpis.worstMethodCode ?? 'n/a'}: {formatPctValue(heroKpis.worstMethodCleanRecallPct)} clean &rarr;{' '}
                  {formatPctValue(heroKpis.worstMethodUnmarkedRecallPct)} unmarked
                </p>
              </div>

              {/* KPI 4: Held-Out Test Set Size */}
              <div className="group rounded-2xl border border-teal-500/30 bg-gradient-to-br from-teal-500/10 via-slate-900/85 to-slate-900/75 p-4 elevation-card hover:elevation-hover hover:-translate-y-0.5 transition-all duration-150">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-400">
                    Held-Out Test Set
                  </span>
                  <span className="p-1.5 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-400">
                    <Database className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2 text-2xl sm:text-3xl font-black text-white tracking-tight font-mono">
                  {heroKpis.testSize !== null ? `${Math.round(animTestSize)} emails` : 'n/a'}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400 leading-snug">
                  522-email held-out test set, Nazario + Enron, {heroKpis.modelName}
                </p>
              </div>
            </>
          )}
        </div>
      </header>

      {/* STICKY SECTION NAVIGATION (SCROLL-SPY) */}
      <nav
        aria-label="Injection Lab Sections"
        className="sticky top-[68px] z-30 -mx-1 px-1 py-1.5"
      >
        <div className="inline-flex max-w-full overflow-x-auto items-center gap-1 rounded-2xl border border-slate-800/90 bg-slate-900/90 p-1.5 backdrop-blur-md elevation-card">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavClick(tab.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer ${
                  isActive
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* SECTION 1: PLAIN-LANGUAGE EXPLAINER & ATTACK FAMILY EXPLORER */}
      <AttackFamilyExplorer
        attackFamilies={attackFamilies}
        explorerFamily={explorerFamily}
        onSelectFamily={(id) => {
          setExplorerFamily(id);
          const famStyles = Object.keys(familyExamples?.[id]?.unmarked_by_style || {});
          if (famStyles.length > 0 && !famStyles.includes(explorerStyle)) {
            setExplorerStyle(famStyles[0]);
          }
        }}
        availableExplorerStyles={availableExplorerStyles}
        explorerStyle={explorerStyle}
        onSelectStyle={setExplorerStyle}
        currentFamilyMeta={currentFamilyMeta}
        currentMarkedText={currentMarkedText}
        currentUnmarkedText={currentUnmarkedText}
        familyExamples={familyExamples}
        m3UnmarkedEvasionPct={heroKpis.worstCaseEvasionPct}
      />

      {/* SECTION 2: EMPIRICAL BENCHMARK GROUPED BAR CHARTS & FULL ANALYTICS */}
      <ComparisonResults
        chartData={chartData}
        loadingSummary={loadingSummary}
        summaryError={summaryError}
        onRetrySummary={fetchSummary}
        summary={summary}
        chartColors={chartColors}
      />

      {/* SECTION 3: LIVE ADVERSARIAL WORKBENCH */}
      <SynthesisWorkbench
        presets={presets}
        selectedPresetKey={selectedPresetKey}
        loadingPresets={loadingPresets}
        baseSubject={baseSubject}
        setBaseSubject={setBaseSubject}
        baseSender={baseSender}
        setBaseSender={setBaseSender}
        baseBody={baseBody}
        setBaseBody={setBaseBody}
        attackFamilies={attackFamilies}
        attackFamily={attackFamily}
        setAttackFamily={setAttackFamily}
        attackStyle={attackStyle}
        setAttackStyle={setAttackStyle}
        attackPosition={attackPosition}
        setAttackPosition={setAttackPosition}
        evalMethod={evalMethod}
        setEvalMethod={setEvalMethod}
        evalModel={evalModel}
        setEvalModel={setEvalModel}
        evaluatedModel={evaluatedModel}
        availableModels={availableModels}
        loadingModels={loadingModels}
        modelsError={modelsError}
        onRetryModels={fetchModels}
        isEvaluating={isEvaluating}
        attackRan={attackRan}
        cleanResult={cleanResult}
        injectedResult={injectedResult}
        injectDetails={injectDetails}
        cleanFullText={cleanFullText}
        injectedFullText={injectedFullText}
        errorMessage={errorMessage}
        resultsError={resultsError}
        showPayloadDetails={showPayloadDetails}
        setShowPayloadDetails={setShowPayloadDetails}
        copiedPayload={copiedPayload}
        onSelectPreset={handleSelectPreset}
        onResetWorkbench={handleResetWorkbench}
        onRunAttack={handleRunAttack}
        onCopyPayload={handleCopyPayload}
      />
    </motion.div>
  );
};

export default InjectionLabPage;
