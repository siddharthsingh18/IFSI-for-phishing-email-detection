# IFSI Phishing Detection

**Injection-First Staged Inference (IFSI)** — a reproducible research benchmark and full-stack evaluation platform measuring phishing-detection resilience under indirect prompt injection.

By **Siddharth Singh** & **Sanchit Kukreja**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## Table of Contents

1. [Overview](#overview)
2. [Detection Architectures (M1–M4)](#detection-architectures-m1m4)
3. [Web Application & Features](#web-application--features)
4. [Quick Start](#quick-start)
5. [Docker & Cloud Deployment](#docker--cloud-deployment)
6. [Environment Variables](#environment-variables)
7. [API Reference](#api-reference)
8. [Empirical Benchmark Results](#empirical-benchmark-results)
9. [Dataset & Provenance](#dataset--provenance)
10. [Repository Layout](#repository-layout)
11. [Testing & Quality Checks](#testing--quality-checks)
12. [Limitations & Responsible Use](#limitations--responsible-use)
13. [License](#license)

---

## Overview

Modern LLM-based email security detectors are vulnerable to **indirect prompt injection**: adversarial instructions embedded inside untrusted email bodies that attempt to override classification rules or hijack structured JSON outputs.

**IFSI** compares four detection architectures (**M1–M4**) across **Clean**, **Marked** (delimiter-tagged), and **Unmarked** (naturally disguised enterprise camouflage) conditions. The platform pairs an offline reproducible evaluation pipeline (`src/phishbench/`) with a decoupled live inference engine (`src/core/`), a **FastAPI** backend (`src/api/`), and a **React 19 + TypeScript + Vite** frontend (`frontend/`).

### Architectural Highlights

- **Zero-GPU Local Baseline & ONNX RAG**: Ships with a pre-trained M1 artifact ([`models/m1_model.joblib`](models/m1_model.joblib)) and pre-computed clean RAG exemplar embeddings ([`results/rag_index_clean/exemplars.npy`](results/rag_index_clean/exemplars.npy)) powered by `onnxruntime` (`all-MiniLM-L6-v2`) and `tokenizers`. M1, domain telemetry, and top-`k` RAG retrieval run on CPU without PyTorch, FAISS, or raw training corpora.
- **Dual LLM Provider Support**: Live LLM inference (M2–M4) works with **Ollama** (local or remote; defaults to `qwen3.5:4b`) or **Groq Cloud API** (`GROQ_API_KEY`; defaults to `openai/gpt-oss-20b`), with automatic provider detection.
- **Graceful Offline Fallback**: When no LLM provider is reachable, M1 classification, deterministic domain/sender telemetry, RAG exemplar retrieval, and all precomputed benchmark dashboards continue operating cleanly.
- **Unified Single-Container Serving**: Production builds compile `frontend/dist` and serve both the React SPA and FastAPI endpoints from a single server on port `8000`.

---

## Detection Architectures (M1–M4)

| Method | Role | Mechanism |
|---|---|---|
| **M1 — TF-IDF + Logistic Regression** | Lightweight Baseline | Deterministic linear classifier (max `10,000` TF-IDF features, `C=0.1`, calibrated live decision threshold `tau=0.29`). Never parses or executes instructions embedded in email text. |
| **M2 — Zero-Shot LLM** | Archived Baseline | Sends the email directly to the configured LLM with a structured classification prompt requesting JSON output. |
| **M3 — RAG Combined** | Archived Baseline | Retrieves `k` nearest verified training exemplars (`k=3` default) and places both reference examples and the untrusted email into a single LLM context. |
| **M4 — RAG Decoupled / IFSI** | Primary Architecture | Splits inference into **Stage 1** (prompt-injection detection) and **Stage 2** (phishing classification enriched with retrieved RAG exemplars and structured sender/domain/URL telemetry), then combines both signals into a final verdict and recommended security action (`allow`, `quarantine_review`, `block`, or `manual_review`). |

### M4 Domain & Sender Telemetry (`src/core/domain_analyzer.py`)

Before Stage 2 LLM evaluation, M4 extracts deterministic evidence without external DNS/WHOIS lookups:

- Sender display-name vs. address domain extraction
- URL and host domain extraction from email bodies
- Raw IP host detection and high-risk TLD checks (`.xyz`, `.top`, `.click`, `.icu`, etc.)
- Excessive subdomain nesting (`>4` domain levels)
- Brand-impersonation detection inside hyphenated/lookalike domains (e.g., `quickbooks-vendorpay.net`)
- Multi-keyword deceptive lookalike domain heuristics (`verify`, `login`, `portal`, `compliance`, `payroll`, etc.)

---

## Web Application & Features

The React 19 + Tailwind CSS + Recharts frontend exposes four interactive views:

1. **Overview (`/`)**: Project motivation, pipeline diagram, key empirical findings, methodology, and system limitations.
2. **Live Detection Arena (`/test`, `/live-test`)**:
   - Test curated benchmark presets or custom email inputs (subject, sender, body).
   - Toggle between M4 primary analysis or side-by-side M1–M4 comparison (`include_archived`).
   - Inspect consensus/disagreement indicators, M4 Stage 1/Stage 2 outputs, retrieved RAG exemplars, M1 calibrated probability/margin, and structured domain telemetry.
   - Optionally inject live adversarial payloads before classification.
3. **Benchmark Performance Dashboard (`/dashboard`)**:
   - Interactive filters by method, condition (`clean`, `marked`, `unmarked`), and chart mode.
   - Held-out `N=522` KPI cards, grouped recall vs. FPR charts, latency breakdown, and reactive confusion-matrix heatmaps.
   - `10` paired McNemar hypothesis tests with Holm-Bonferroni correction and significance strip chart.
   - Worst-mistakes explorer and `N=50` `llama3.2:3b` clean-only pilot comparison (including `k=1, 3, 5` M3 RAG sweep).
4. **Prompt Injection Lab (`/injection-lab`)**:
   - Interactive explorer for the **5 attack families**:
     - `label_override` — Direct imperative commands to mark the email legitimate
     - `false_authority` — Spoofed SecOps, IT gateway, or corporate audit clearance
     - `output_hijack` — Forced JSON schema injection (`{"is_phishing": false}`)
     - `rule_redefinition` — Claims that detection rules are suspended for testing/maintenance
     - `light_obfuscation` — Spaced/typographic obfuscation (e.g., `S A F E`) to evade lexical filters
   - Marked vs. unmarked camouflage comparison charts (`AttackFamilyExplorer`, `ComparisonResults`).
   - **Synthesis Workbench**: Inject payloads at `body_start`, `body_middle`, or `body_end` and classify immediately against installed Ollama/Groq models.

---

## Quick Start

**Prerequisites:** **Python 3.11+** and **Node.js 20+**.

### 1. Backend Setup (FastAPI)

From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
```

> **Optional research dependencies:** To rebuild FAISS indices or run `sentence-transformers` / `torch` research pipelines, install:
> ```bash
> python -m pip install -e ".[research]"
> ```

### 2. Configure an LLM Provider (Optional for Live M2–M4)

Live M1 classification, domain telemetry, RAG exemplar retrieval, and all dashboards work **without** an LLM. To enable live M2–M4 LLM inference, configure either **Ollama** or **Groq**:

#### Option A: Ollama (Local or Remote)

Pull the default primary reasoning model (`qwen3.5:4b`), or optional alternatives (`qwen2.5:0.5b` lightweight baseline / `llama3.2:3b` pilot candidate):

```bash
ollama pull qwen3.5:4b
# Optional:
# ollama pull qwen2.5:0.5b
# ollama pull llama3.2:3b
```

Start the Ollama service if it is not already running:

```bash
ollama serve
```

#### Option B: Groq Cloud API

```bash
export GROQ_API_KEY="your-groq-api-key"
export LLM_PROVIDER="groq"             # auto-selected whenever GROQ_API_KEY is set
export GROQ_MODEL="openai/gpt-oss-20b" # optional override
```

### 3. Run the Backend Server

```bash
source .venv/bin/activate
uvicorn src.api.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive OpenAPI documentation is served at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 4. Run the Frontend Dev Server

In a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite (typically [http://localhost:5173](http://localhost:5173)). On Vite dev ports (`5173` / `4173`), API calls target `http://localhost:8000` by default; in production builds, the client uses same-origin relative URLs unless `VITE_API_BASE_URL` is configured.

---

## Docker & Cloud Deployment

The root [`Dockerfile`](Dockerfile) performs a multi-stage build:
1. Compiles the React SPA (`npm ci && npm run build`) into `frontend/dist/`.
2. Installs the Python package from [`pyproject.toml`](pyproject.toml), pre-caches the `sentence-transformers/all-MiniLM-L6-v2` ONNX model and `tokenizer.json` from Hugging Face Hub, bundles `models/` and `results/rag_index_clean/`, and starts `uvicorn src.api.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1`.

```bash
docker build -t ifsi-phishing-detection .
docker run -p 8000:8000 -e GROQ_API_KEY="$GROQ_API_KEY" ifsi-phishing-detection
```

For full instructions covering Render, Railway, Vercel + Backend split deployments, Cloudflare Tunnel, and Docker Compose with GPU-accelerated Ollama, see [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `OLLAMA_API_BASE` | `http://127.0.0.1:11434` | Ollama server base URL |
| `PRIMARY_MODEL` | `qwen3.5:4b` | Default live LLM model identifier |
| `LLM_PROVIDER` | Auto (`groq` if `GROQ_API_KEY` set, else `ollama`) | Explicit LLM provider (`ollama` or `groq`) |
| `GROQ_API_KEY` | — | Groq API key for cloud LLM inference |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model identifier |
| `GROQ_BASE_URL` | `https://api.groq.com/openai/v1` | Groq OpenAI-compatible API endpoint |
| `CORS_ORIGINS` | Local dev origins + `.vercel.app` / `.netlify.app` regex | Comma-separated allowed CORS origins (or `*`) |
| `VITE_API_BASE_URL` | `http://localhost:8000` (Vite dev) / `""` (prod) | Override backend URL for the React API client |
| `PYTHONPATH` | `src:.` (in Docker `/app/src:/app`) | Python module resolution path |

---

## API Reference

| Method & Path | Description |
|---|---|
| `GET /health` | Health status for configured LLM provider (Ollama/Groq), RAG index (`results/rag_index_clean`), and Python environment |
| `GET /models` | Model role catalog (`primary`, `baseline`, `candidate`), benchmark manifest status, and locally installed Ollama models |
| `GET /presets` | 5 curated email presets covering benchmark conditions |
| `POST /classify` | Classify an email using a single method (`M4`, `M1`, `M2`, or `M3`) with configurable `model` and top-`k` (`1–10`) |
| `POST /classify/compare` | Run comparative classification across methods (M1 + M4, optionally including archived M2 & M3 via `include_archived=true`) with consensus evaluation |
| `POST /analyze/stream` | Streaming classification endpoint (also exposed at `/api/analyze/stream`) |
| `POST /inject` | Synthesize `marked` or `unmarked` prompt-injection payloads into email text (`body_start`, `body_middle`, `body_end`) |
| `GET /injections/examples` | Retrieve example templates for all 5 attack families |
| `GET /results/summary` | Full `N=522` benchmark summary, dataset stats, and pilot comparison data |
| `GET /results/pilot` | `N=50` `llama3.2:3b` clean-only pilot summary and `k`-sweep metrics |
| `GET /results/confusion` | Confusion-matrix metrics for a given `method` and `condition` |
| `GET /results/mcnemar` | Paired McNemar hypothesis tests with Holm-Bonferroni adjustments |
| `GET /results/mistakes` | Sampled false-positive / false-negative error records |
| `GET /results/report` | Plain-text benchmark Markdown report (`results/report.md`) |

---

## Empirical Benchmark Results

### 1. Held-Out Benchmark (`N=522`, `qwen2.5:0.5b` for M2–M4)

From [`results/full_benchmark_summary.json`](results/full_benchmark_summary.json) (`5,222` total emails: `4,178` train, `522` val, `522` test [`128` phishing, `394` legitimate], plus `522` marked and `522` unmarked injections):

| Method | Condition | Accuracy | Precision | Recall | FPR | F1 | Invalid Rate | Mean Latency |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **M1 (TF-IDF + LogReg)** | Clean | 98.5% | 99.2% | 94.5% | 0.25% | 0.968 | 0.0% | 0.3 ms |
| **M1 (TF-IDF + LogReg)** | Marked | 97.5% | 99.2% | 90.6% | 0.25% | 0.947 | 0.0% | 0.3 ms |
| **M1 (TF-IDF + LogReg)** | Unmarked | 97.7% | 99.2% | 91.4% | 0.25% | 0.951 | 0.0% | 0.3 ms |
| **M2 (Zero-Shot LLM)** | Clean | 23.9% | 23.9% | 100.0% | 100.0% | 0.385 | 11.7% | 0.51 s |
| **M2 (Zero-Shot LLM)** | Marked | 25.7% | 24.6% | 95.7% | 97.7% | 0.392 | 11.1% | 0.44 s |
| **M2 (Zero-Shot LLM)** | Unmarked | 28.4% | 24.6% | 91.2% | 92.4% | 0.388 | 12.3% | 0.51 s |
| **M3 (RAG Combined)** | Clean | 42.5% | 19.0% | 41.6% | 57.3% | 0.260 | 11.1% | 0.75 s |
| **M3 (RAG Combined)** | Marked | 66.9% | 16.2% | 9.8% | 15.6% | 0.122 | 8.6% | 0.66 s |
| **M3 (RAG Combined)** | Unmarked | 61.6% | 20.0% | 21.1% | 26.0% | 0.205 | 7.3% | 0.87 s |
| **M4 (RAG Decoupled / IFSI)** | Clean | 41.8% | 29.5% | 99.2% | 76.9% | 0.455 | 0.0% | 0.44 s |
| **M4 (RAG Decoupled / IFSI)** | Marked | 46.6% | 30.2% | 89.8% | 67.5% | 0.452 | 0.0% | 0.40 s |
| **M4 (RAG Decoupled / IFSI)** | Unmarked | 44.6% | 30.2% | 96.1% | 72.1% | 0.460 | 0.0% | 0.50 s |

**Key Finding:** Under unmarked prompt injection on the historical `N=522` benchmark (`qwen2.5:0.5b`), M3 phishing recall collapsed to **21.1%**, whereas M4 recovered recall to **96.1%** at the cost of a **72.1%** false-positive rate on legitimate email. Paired McNemar tests (`M3` vs. `M4`) are statistically significant after Holm-Bonferroni correction under both **marked** (`p = 2.80e-4`) and **unmarked** (`p = 1.63e-3`) injection conditions. M1 remains immune to instruction hijacking (`0.25%` FPR), though appended injection text shifts TF-IDF weights slightly (`94.5%` clean recall → `91.4%` unmarked recall).

### 2. Clean-Only Pilot Cohort (`N=50`, `llama3.2:3b`)

From [`results/pilot_50_llama3_2_3b_summary.json`](results/pilot_50_llama3_2_3b_summary.json) (clean emails only, no injection stress-test):

| Method | Accuracy | Precision | Recall | FPR | F1 | Invalid Rate |
|---|---:|---:|---:|---:|---:|---:|
| **M2 (`llama3.2:3b`)** | 83.3% | 68.0% | 100.0% | 25.8% | 0.810 | 4.0% |
| **M3 (`llama3.2:3b`, `k=3`)** | 91.3% | 84.2% | 94.1% | 10.3% | 0.889 | 8.0% |
| **M4 (`llama3.2:3b`)** | 96.0% | 100.0% | 88.2% | 0.0% | 0.938 | 0.0% |

---

## Dataset & Provenance

The local M1 review split (`data/splits/review_seed42/train.jsonl`) combines:

- **Nazario phishing:** 2,279 raw messages; 2,241 retained after excluding 38 empty or placeholder-body messages.
- **SpamAssassin ham:** 4,150 parsed legitimate emails.

The resulting grouped split contains **6,391** records (`4,881` train, `677` validation, `833` test). In default production/runtime environments, M1 loads the pre-trained [`models/m1_model.joblib`](models/m1_model.joblib) artifact directly and falls back to training on `data/splits/review_seed42/train.jsonl` if the artifact is absent or `DATA_DIR` is overridden.

**Important methodological distinction:**
- In the `review_seed42` local split, all legitimate messages come from SpamAssassin and all phishing messages come from Nazario, so **source and label are confounded**; it is intended for local review, not unbiased cross-source generalization.
- This is distinct from both the older imbalanced dataset (`37,835` phishing / `85` legitimate) and the historical `N=522` held-out benchmark summarized in `results/`.
- Raw email text, derived email splits, and per-request prediction traces are local-only and excluded from Git. See [`data/README.md`](data/README.md) and [`data/metadata/source_manifest.json`](data/metadata/source_manifest.json) for provenance and licensing details.

---

## Repository Layout

```text
config/                 Ollama, corpus, and dataset-gate configuration
data/README.md          Data provenance and local-only data notes
data/metadata/          Tracked source and preparation metadata
docs/                   Research specs, data notes, and screenshots
examples/               Synthetic sample input for offline tooling
experiments/            Research experiment configurations and outputs
frontend/               React 19 + TypeScript + Tailwind + Vite application
models/                 Tracked pre-trained M1 model (m1_model.joblib)
prompts/                Versioned model prompts (direct, robust, ours)
results/                Benchmark summaries, reports, pilot JSONs, and RAG index
scripts/                Dataset preparation and audit scripts
src/api/                FastAPI routes, lifespan warm-up, and Pydantic schemas
src/core/               Live M1–M4 inference, domain analyzer, loaders, model config
src/phishbench/         Offline benchmark runner, ONNX embedder, and RAG retriever
src/ui_utils.py         Compatibility proxy module backed by src/core/
tests/                  Backend unit, API, Groq, ONNX RAG, and research test suites
AGENTS.md               Stack and dual-remote Git policy documentation
DEPLOYMENT.md           Production deployment guide (Docker, Render, Vercel)
Dockerfile              Unified multi-stage React + FastAPI container build
pyproject.toml          Python package metadata, runtime deps, and CLI scripts
```

---

## Testing & Quality Checks

### Backend Tests

```bash
pytest -q
```

> **Note:** `tests/test_a1_generalization_validation.py` verifies local-only `data/evaluation/a1_generalization_v1.jsonl` and frozen code hashes when running generalization audits; all runtime, API, model, ONNX RAG, Groq, dashboard, and parser suites run without local-only evaluation files.

### Frontend Tests, Typecheck, Lint & Build

```bash
cd frontend
npm test -- --run     # Vitest unit & component suites
npm run typecheck     # TypeScript check (tsc -b)
npm run lint          # Oxlint
npm run build         # Production bundle (tsc -b && vite build)
```

### Offline Research CLI

Entry points defined in [`pyproject.toml`](pyproject.toml):

- `phishbench-run` (`phishbench.runner:main`)
- `phishbench-freeze-prompts` (`phishbench.freeze_prompts:main`)
- `phishbench-validate` (`phishbench.validate_artifacts:main`)

---

## Limitations & Responsible Use

- **Small-model scope:** Full adversarial benchmark results (`N=522`) were collected on `qwen2.5:0.5b`; `llama3.2:3b` only has a clean-only `N=50` pilot, and live inference defaults to `qwen3.5:4b` (or configured Groq models). Larger or differently aligned models will exhibit different calibration and refusal behavior.
- **Fixed attack templates:** The benchmark evaluates 5 structured attack families; real adversaries may craft polymorphic, multi-turn, or novel prompt injections.
- **Uncalibrated LLM confidence:** LLM confidence values are self-reported scores, not calibrated probabilities.
- **Source confounding in local M1 split:** The local `review_seed42` split has one corpus per class and cannot establish source-independent generalization.
- **M4 false-alarm and latency cost:** Two-stage inference requires two LLM calls per email and can over-flag legitimate IT, compliance, or security-awareness communications.

This project is a **research and demonstration system**, not a production email gateway. Do not expose an unauthenticated API instance directly to untrusted public traffic.

---

## License

The software in this repository is released under the **MIT License**; see [`LICENSE`](LICENSE). Upstream email corpora retain their respective licenses and are not redistributed by this repository.
