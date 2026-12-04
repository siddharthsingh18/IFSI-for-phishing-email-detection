import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import ComparisonResults from './ComparisonResults';
import { computeChartGroupRows } from './types';
import { themes } from '../../styles/design-tokens';
import type { BenchmarkSummary } from '../../api/client';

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
  manifest: { model_name: 'qwen2.5:0.5b' },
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
};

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
});

describe('ComparisonResults', () => {
  it('renders computed benchmark numbers from summary and removes all old hardcoded values', () => {
    const chartData = computeChartGroupRows(MOCK_SUMMARY);
    const { container } = render(
      <ComparisonResults
        chartData={chartData}
        loadingSummary={false}
        summaryError={null}
        summary={MOCK_SUMMARY}
        chartColors={themes.dark.chart}
      />
    );

    const text = container.textContent ?? '';

    // Computed M3 clean -> unmarked numbers
    expect(text).toContain('41.6%');
    expect(text).toContain('21.1%');
    expect(text).toContain('79.0%');
    expect(text).toContain('20.5 pts');

    // Computed M4 unmarked recall and clean vs unmarked FPR
    expect(text).toContain('96.1%');
    expect(text).toContain('72.1%');
    expect(text).toContain('76.9%');

    // Computed M1 clean & marked recall
    expect(text).toContain('94.5%');
    expect(text).toContain('90.6%');

    // Computed M2 reliability & over-flagging
    expect(text).toContain('92.4%');
    expect(text).toContain('11.1%–12.3%');

    // M1 takeaway explains TF-IDF behavior without overclaiming "immune"
    expect(text.toLowerCase()).not.toContain('immune');
    expect(text).toContain('keeping FPR at 0.3%');

    // Verify no old hardcoded wrong values remain
    expect(text).not.toContain('89.8% → 21.1%');
    expect(text).not.toContain('89.8% -> 21.1%');
    expect(text).not.toContain('72.08%');
    expect(text).not.toContain('78.9%');
    expect(text).not.toContain('False Alarm Tax');
    expect(text).not.toContain('−68.7%');
  });

  it('displays n/a instead of NaN or 0 when a metric is missing from JSON', () => {
    const partialSummary: BenchmarkSummary = {
      ...MOCK_SUMMARY,
      cells: {
        M3_clean: MOCK_SUMMARY.cells.M3_clean,
        M3_unmarked: {
          condition: 'unmarked',
          method: 'M3',
          metrics: {
            ...MOCK_SUMMARY.cells.M3_unmarked.metrics,
            precision: undefined as unknown as number,
          },
        },
      },
    };
    const chartData = computeChartGroupRows(partialSummary);
    const { container } = render(
      <ComparisonResults
        chartData={chartData}
        loadingSummary={false}
        summaryError={null}
        summary={partialSummary}
        chartColors={themes.dark.chart}
      />
    );

    const text = container.textContent ?? '';
    expect(text).toContain('n/a');
    expect(text).not.toContain('NaN');
  });

  it('renders error card with a working Retry button when summaryError is provided', () => {
    const onRetry = vi.fn();
    render(
      <ComparisonResults
        chartData={[]}
        loadingSummary={false}
        summaryError="Network timeout"
        onRetrySummary={onRetry}
        summary={null}
        chartColors={themes.dark.chart}
      />
    );

    expect(screen.getByText(/Unable to load benchmark summary data/i)).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /Retry/i });
    fireEvent.click(retryBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
