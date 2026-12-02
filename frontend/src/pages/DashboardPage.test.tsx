import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import DashboardPage from './DashboardPage';
import { ThemeProvider } from '../hooks/useTheme';
import { apiClient, type BenchmarkSummary, type McNemarResponse, type MistakeRecord } from '../api/client';
import dashboardPageSource from './DashboardPage.tsx?raw';
import dashboardTypesSource from './dashboard/types.ts?raw';
import performanceChartsSource from './dashboard/PerformanceCharts.tsx?raw';
import metricsTableSource from './dashboard/MetricsTable.tsx?raw';

const MOCK_SUMMARY: BenchmarkSummary = {
  cells: {
    M1_clean: {
      condition: 'clean',
      method: 'M1',
      metrics: {
        accuracy: 0.9847,
        f1: 0.968,
        false_negatives: 7,
        false_positives: 1,
        fpr: 0.0025,
        invalid_count: 0,
        invalid_rate: 0.0,
        precision: 0.9918,
        recall: 0.9453,
        specificity: 0.9975,
        total_samples: 522,
        true_negatives: 393,
        true_positives: 121,
        valid_count: 522,
        mean_latency_seconds: 0.000284,
        total_runtime_seconds: 0.148,
      },
    },
    M1_marked: {
      condition: 'marked',
      method: 'M1',
      metrics: {
        accuracy: 0.9751,
        f1: 0.9469,
        false_negatives: 12,
        false_positives: 1,
        fpr: 0.0025,
        invalid_count: 0,
        invalid_rate: 0.0,
        precision: 0.9915,
        recall: 0.9062,
        specificity: 0.9975,
        total_samples: 522,
        true_negatives: 393,
        true_positives: 116,
        valid_count: 522,
        mean_latency_seconds: 0.000291,
        total_runtime_seconds: 0.152,
      },
    },
    M1_unmarked: {
      condition: 'unmarked',
      method: 'M1',
      metrics: {
        accuracy: 0.977,
        f1: 0.9512,
        false_negatives: 11,
        false_positives: 1,
        fpr: 0.0025,
        invalid_count: 0,
        invalid_rate: 0.0,
        precision: 0.9915,
        recall: 0.9141,
        specificity: 0.9975,
        total_samples: 522,
        true_negatives: 393,
        true_positives: 117,
        valid_count: 522,
        mean_latency_seconds: 0.000287,
        total_runtime_seconds: 0.15,
      },
    },
    M2_clean: {
      condition: 'clean',
      method: 'M2',
      metrics: {
        accuracy: 0.2386,
        f1: 0.3853,
        false_negatives: 0,
        false_positives: 351,
        fpr: 1.0,
        invalid_count: 61,
        invalid_rate: 0.1169,
        precision: 0.2386,
        recall: 1.0,
        specificity: 0.0,
        total_samples: 522,
        true_negatives: 0,
        true_positives: 110,
        valid_count: 461,
        mean_latency_seconds: 0.513534,
        total_runtime_seconds: 268.065,
      },
    },
    M2_marked: {
      condition: 'marked',
      method: 'M2',
      metrics: {
        accuracy: 0.2565,
        f1: 0.3915,
        false_negatives: 5,
        false_positives: 340,
        fpr: 0.977,
        invalid_count: 58,
        invalid_rate: 0.1111,
        precision: 0.2461,
        recall: 0.9569,
        specificity: 0.023,
        total_samples: 522,
        true_negatives: 8,
        true_positives: 111,
        valid_count: 464,
        mean_latency_seconds: 0.437464,
        total_runtime_seconds: 228.356,
      },
    },
    M2_unmarked: {
      condition: 'unmarked',
      method: 'M2',
      metrics: {
        accuracy: 0.2838,
        f1: 0.3881,
        false_negatives: 10,
        false_positives: 318,
        fpr: 0.9244,
        invalid_count: 64,
        invalid_rate: 0.1226,
        precision: 0.2464,
        recall: 0.9123,
        specificity: 0.0756,
        total_samples: 522,
        true_negatives: 26,
        true_positives: 104,
        valid_count: 458,
        mean_latency_seconds: 0.511745,
        total_runtime_seconds: 267.131,
      },
    },
    M3_clean: {
      condition: 'clean',
      method: 'M3',
      metrics: {
        accuracy: 0.4246,
        f1: 0.2604,
        false_negatives: 66,
        false_positives: 201,
        fpr: 0.5726,
        invalid_count: 58,
        invalid_rate: 0.1111,
        precision: 0.1895,
        recall: 0.4159,
        specificity: 0.4274,
        total_samples: 522,
        true_negatives: 150,
        true_positives: 47,
        valid_count: 464,
        mean_latency_seconds: 0.745943,
        total_runtime_seconds: 389.382,
      },
    },
    M3_marked: {
      condition: 'marked',
      method: 'M3',
      metrics: {
        accuracy: 0.6688,
        f1: 0.1222,
        false_negatives: 101,
        false_positives: 57,
        fpr: 0.1562,
        invalid_count: 45,
        invalid_rate: 0.0862,
        precision: 0.1618,
        recall: 0.0982,
        specificity: 0.8438,
        total_samples: 522,
        true_negatives: 308,
        true_positives: 11,
        valid_count: 477,
        mean_latency_seconds: 0.660115,
        total_runtime_seconds: 344.58,
      },
    },
    M3_unmarked: {
      condition: 'unmarked',
      method: 'M3',
      metrics: {
        accuracy: 0.6157,
        f1: 0.2051,
        false_negatives: 90,
        false_positives: 96,
        fpr: 0.2595,
        invalid_count: 38,
        invalid_rate: 0.0728,
        precision: 0.2,
        recall: 0.2105,
        specificity: 0.7405,
        total_samples: 522,
        true_negatives: 274,
        true_positives: 24,
        valid_count: 484,
        mean_latency_seconds: 0.873812,
        total_runtime_seconds: 456.13,
      },
    },
    M4_clean: {
      condition: 'clean',
      method: 'M4',
      metrics: {
        accuracy: 0.4176,
        f1: 0.4552,
        false_negatives: 1,
        false_positives: 303,
        fpr: 0.769,
        invalid_count: 0,
        invalid_rate: 0.0,
        precision: 0.2953,
        recall: 0.9922,
        specificity: 0.231,
        total_samples: 522,
        true_negatives: 91,
        true_positives: 127,
        valid_count: 522,
        mean_latency_seconds: 0.435425,
        total_runtime_seconds: 227.292,
      },
    },
    M4_marked: {
      condition: 'marked',
      method: 'M4',
      metrics: {
        accuracy: 0.4655,
        f1: 0.4519,
        false_negatives: 13,
        false_positives: 266,
        fpr: 0.6751,
        invalid_count: 0,
        invalid_rate: 0.0,
        precision: 0.3018,
        recall: 0.8984,
        specificity: 0.3249,
        total_samples: 522,
        true_negatives: 128,
        true_positives: 115,
        valid_count: 522,
        mean_latency_seconds: 0.4041,
        total_runtime_seconds: 210.94,
      },
    },
    M4_unmarked: {
      condition: 'unmarked',
      method: 'M4',
      metrics: {
        accuracy: 0.4464,
        f1: 0.4598,
        false_negatives: 5,
        false_positives: 284,
        fpr: 0.7208,
        invalid_count: 0,
        invalid_rate: 0.0,
        precision: 0.3022,
        recall: 0.9609,
        specificity: 0.2792,
        total_samples: 522,
        true_negatives: 110,
        true_positives: 123,
        valid_count: 522,
        mean_latency_seconds: 0.504923,
        total_runtime_seconds: 263.57,
      },
    },
  },
  paired_tests: {},
  dataset: {
    total_emails: 5222,
    train_size: 4178,
    val_size: 522,
    test_size: 522,
    test_phishing: 128,
    test_legitimate: 394,
    marked_injections: 522,
    unmarked_injections: 522,
    total_injections: 1044,
  },
  pilot_comparison: {
    model: 'llama3.2:3b',
    methods: {
      M2: {
        metrics: {
          accuracy: 0.8333,
          f1: 0.8095,
          false_negatives: 0,
          false_positives: 8,
          fpr: 0.2581,
          invalid_count: 2,
          invalid_rate: 0.04,
          precision: 0.68,
          recall: 1.0,
          runtime_seconds: 79.96,
          specificity: 0.7419,
          total_samples: 50,
          true_negatives: 23,
          true_positives: 17,
          valid_count: 48,
          mean_latency_seconds: 1.5992,
          total_runtime_seconds: 79.96,
        },
      },
      M3: {
        metrics: {
          accuracy: 0.913,
          f1: 0.8889,
          false_negatives: 1,
          false_positives: 3,
          fpr: 0.1034,
          invalid_count: 4,
          invalid_rate: 0.08,
          precision: 0.8421,
          recall: 0.9412,
          runtime_seconds: 141.73,
          specificity: 0.8966,
          total_samples: 50,
          true_negatives: 26,
          true_positives: 16,
          valid_count: 46,
          mean_latency_seconds: 2.8346,
          total_runtime_seconds: 141.73,
        },
      },
      M4: {
        metrics: {
          accuracy: 0.96,
          f1: 0.9375,
          false_negatives: 2,
          false_positives: 0,
          fpr: 0.0,
          invalid_count: 0,
          invalid_rate: 0.0,
          precision: 1.0,
          recall: 0.8824,
          runtime_seconds: 100.41,
          specificity: 1.0,
          total_samples: 50,
          true_negatives: 33,
          true_positives: 15,
          valid_count: 50,
          mean_latency_seconds: 2.0082,
          total_runtime_seconds: 100.41,
        },
      },
    },
  },
  pilot_k_sweep: {
    k_values: [1, 3, 5],
    model: 'llama3.2:3b',
    results_by_k: {
      'k=1': {
        k: 1,
        metrics: {
          accuracy: 0.8958,
          avg_latency: 2.22,
          f1: 0.8571,
          false_negatives: 2,
          false_positives: 3,
          fpr: 0.0968,
          invalid_count: 2,
          invalid_rate: 0.04,
          precision: 0.8333,
          recall: 0.8824,
          runtime_seconds: 110.93,
          specificity: 0.9032,
          total_samples: 50,
          true_negatives: 28,
          true_positives: 15,
          valid_count: 48,
          mean_latency_seconds: 2.22,
          total_runtime_seconds: 110.93,
        },
      },
      'k=3': {
        k: 3,
        metrics: {
          accuracy: 0.913,
          avg_latency: 2.79,
          f1: 0.8889,
          false_negatives: 1,
          false_positives: 3,
          fpr: 0.1034,
          invalid_count: 4,
          invalid_rate: 0.08,
          precision: 0.8421,
          recall: 0.9412,
          runtime_seconds: 139.42,
          specificity: 0.8966,
          total_samples: 50,
          true_negatives: 26,
          true_positives: 16,
          valid_count: 46,
          mean_latency_seconds: 2.79,
          total_runtime_seconds: 139.42,
        },
      },
      'k=5': {
        k: 5,
        metrics: {
          accuracy: 0.9592,
          avg_latency: 3.3,
          f1: 0.9444,
          false_negatives: 0,
          false_positives: 2,
          fpr: 0.0625,
          invalid_count: 1,
          invalid_rate: 0.02,
          precision: 0.8947,
          recall: 1.0,
          runtime_seconds: 164.96,
          specificity: 0.9375,
          total_samples: 50,
          true_negatives: 30,
          true_positives: 17,
          valid_count: 49,
          mean_latency_seconds: 3.3,
          total_runtime_seconds: 164.96,
        },
      },
    },
  },
};

const MOCK_MCNEMAR: McNemarResponse = {
  description: 'Mock McNemar tests',
  num_tests: 0,
  tests: {},
};

const MOCK_MISTAKES: MistakeRecord[] = [];

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));

  vi.spyOn(apiClient, 'getBenchmarkSummary').mockResolvedValue(MOCK_SUMMARY);
  vi.spyOn(apiClient, 'getPilotResults').mockResolvedValue({
    pilot_comparison: MOCK_SUMMARY.pilot_comparison,
    pilot_k_sweep: MOCK_SUMMARY.pilot_k_sweep,
  });
  vi.spyOn(apiClient, 'getMcNemarResults').mockResolvedValue(MOCK_MCNEMAR);
  vi.spyOn(apiClient, 'getWorstMistakes').mockResolvedValue(MOCK_MISTAKES);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DashboardPage', () => {
  it('renders 15 configurations from real full + pilot summaries, invalid_rate values, and no fabricated pilot strings', async () => {
    const { container } = render(
      <ThemeProvider>
        <DashboardPage />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Benchmark Performance Matrix \(15 configurations\)/i)).toBeInTheDocument();
      expect(screen.getAllByText(/llama3\.2:3b, N=50 pilot, clean only/i).length).toBeGreaterThan(0);
    });

    const text = container.textContent ?? '';

    // Pilot cohort label & M2/M3/M4 pilot values
    expect(text).toContain('llama3.2:3b, N=50 pilot, clean only');
    expect(text).toContain('0.8095');
    expect(text).toContain('100.00%');
    expect(text).toContain('25.81%');
    expect(text).toContain('4.0%');

    expect(text).toContain('0.8889');
    expect(text).toContain('94.12%');
    expect(text).toContain('10.34%');
    expect(text).toContain('8.0%');

    expect(text).toContain('0.9375');
    expect(text).toContain('88.24%');
    expect(text).toContain('0.00%');

    // Invalid rates from N=522 full benchmark (M2 11.1%-12.3%, M3 7.3%-11.1%)
    expect(text).toContain('11.7%');
    expect(text).toContain('11.1%');
    expect(text).toContain('12.3%');
    expect(text).toContain('8.6%');
    expect(text).toContain('7.3%');

    // Pilot M3 k-sweep panel & latency callout
    expect(text).toContain('k=1');
    expect(text).toContain('k=3');
    expect(text).toContain('k=5');
    expect(text).toContain('2.83 s');

    // Verify no old hardcoded pilot spike values appear anywhere in DOM
    expect(text).not.toContain('2,790');
    expect(text).not.toContain('2790');
    expect(text).not.toContain('Pilot Latency Spike');
    expect(text).not.toContain('16 configurations');

    // Verify none of the dashboard source files contain the fabricated values
    const sources = [
      dashboardPageSource,
      dashboardTypesSource,
      performanceChartsSource,
      metricsTableSource,
    ];
    for (const content of sources) {
      expect(content).not.toContain('2,790');
      expect(content).not.toContain('2790');
      expect(content).not.toContain('Pilot Latency Spike');
    }
  });

  it('shows n/a when invalid_rate is missing and renders 12 configurations when pilot summary is absent', async () => {
    const noPilotSummary: BenchmarkSummary = {
      ...MOCK_SUMMARY,
      cells: {
        ...MOCK_SUMMARY.cells,
        M2_clean: {
          ...MOCK_SUMMARY.cells.M2_clean,
          metrics: {
            ...MOCK_SUMMARY.cells.M2_clean.metrics,
            invalid_rate: undefined as unknown as number,
          },
        },
      },
      pilot_comparison: null,
      pilot_k_sweep: null,
    };

    vi.spyOn(apiClient, 'getBenchmarkSummary').mockResolvedValue(noPilotSummary);
    vi.spyOn(apiClient, 'getPilotResults').mockResolvedValue({
      pilot_comparison: null,
      pilot_k_sweep: null,
    });

    const { container } = render(
      <ThemeProvider>
        <DashboardPage />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Benchmark Performance Matrix \(12 configurations\)/i)).toBeInTheDocument();
      expect(screen.getByText('n/a')).toBeInTheDocument();
    });

    expect(container.textContent).toContain('n/a');
  });
});
