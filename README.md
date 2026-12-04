# IFSI Phishing Detection

A research benchmark and full-stack evaluation platform comparing phishing-detection methods under indirect prompt injection.

By Siddharth Singh & Sanchit Kukreja

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

IFSI evaluates four phishing-detection architectures (**M1–M4**), ranging from a classical TF-IDF + Logistic Regression baseline to Retrieval-Augmented Generation (RAG) and **Injection-First Staged Inference (M4)**. It examines whether LLM-based detectors preserve accurate phishing verdicts when untrusted email text embeds indirect prompt-injection instructions. The repository provides a **React 19 + Vite** web application and a **FastAPI** backend for live email classification, adversarial injection synthesis, and interactive benchmark diagnostics.

## Key Features

- **Live Detection Arena (`/test`, `/live-test`)**: Run single-model or side-by-side M1–M4 classification with domain/sender telemetry, retrieved RAG exemplars, and optional prompt-injection synthesis.
- **Benchmark Performance Dashboard (`/dashboard`)**: Explore held-out (`N=522`) metrics across Clean, Marked, and Unmarked conditions, confusion-matrix heatmaps, McNemar paired hypothesis tests, worst mistakes, and the `N=50` `llama3.2:3b` pilot cohort.
- **Prompt Injection Lab (`/injection-lab`)**: Inspect the 5 attack families (`label_override`, `system_role_confusion`, `fake_compliance_clearance`, `benign_intent_injection`, `urgency_suppression`), compare benchmark resilience, and synthesize marked/unmarked adversarial payloads live.
- **Zero-GPU Local Baseline & ONNX RAG**: Ships with a pre-trained M1 artifact ([`models/m1_model.joblib`](models/m1_model.joblib)) and pre-computed clean RAG exemplars ([`results/rag_index_clean/exemplars.npy`](results/rag_index_clean/exemplars.npy)) powered by `onnxruntime` (`all-MiniLM-L6-v2`) so M1, domain telemetry, and retrieval run on CPU without PyTorch or raw training corpora.
- **Flexible LLM Providers**: Supports local/remote **Ollama** (`qwen3.5:4b` default) and **Groq** (`GROQ_API_KEY`), with graceful degradation to offline telemetry + M1 fallback when no LLM provider is connected.

## Quick Start

Requires **Python 3.11+** and **Node.js 20+**.

### 1. Backend (FastAPI)

From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
```

> **Optional research extras:** To rebuild FAISS indices or run `sentence-transformers` / `torch` training workflows locally, install `python -m pip install -e ".[research]"`.

#### Configure an LLM Provider (Optional for Live M2–M4)

**Option A — Ollama (local or remote):**

Pull the configured default live model (`qwen3.5:4b`), or the lightweight baseline (`qwen2.5:0.5b`) / promotion candidate (`llama3.2:3b`):

```bash
ollama pull qwen3.5:4b
# Optional alternatives:
# ollama pull qwen2.5:0.5b
# ollama pull llama3.2:3b
```

Start Ollama if it is not already running:

```bash
ollama serve
```

**Option B — Groq Cloud API:**

```bash
export GROQ_API_KEY="your-groq-api-key"
export LLM_PROVIDER="groq"            # auto-selected when GROQ_API_KEY is set
export GROQ_MODEL="openai/gpt-oss-20b" # optional override
```

Start the FastAPI server from the repository root:

```bash
source .venv/bin/activate
uvicorn src.api.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive API docs are available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 2. Frontend (React 19 + Vite)

In a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite (typically [http://localhost:5173](http://localhost:5173)). During local Vite dev (`5173` / `4173`), API calls target `http://localhost:8000` by default; in production builds, the client uses same-origin relative URLs unless `VITE_API_BASE_URL` is set.

### 3. Unified Docker / Cloud Deployment

The root [`Dockerfile`](Dockerfile) builds the React SPA (`frontend/dist`) and serves both the frontend and FastAPI API from a single container on port `8000` (with the `all-MiniLM-L6-v2` ONNX model pre-cached). See [`DEPLOYMENT.md`](DEPLOYMENT.md) for Render, Vercel, Cloudflare Tunnel, and Docker Compose instructions.

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `OLLAMA_API_BASE` | `http://127.0.0.1:11434` | Ollama server base URL |
| `PRIMARY_MODEL` | `qwen3.5:4b` | Default live LLM identifier |
| `LLM_PROVIDER` | Auto (`groq` if `GROQ_API_KEY` set, else `ollama`) | Explicit LLM provider (`ollama` or `groq`) |
| `GROQ_API_KEY` | — | Groq API key for cloud LLM inference |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model identifier |
| `GROQ_BASE_URL` | `https://api.groq.com/openai/v1` | Groq OpenAI-compatible base URL |
| `CORS_ORIGINS` | Local dev ports + regex | Comma-separated allowed CORS origins (or `*`) |
| `VITE_API_BASE_URL` | `http://localhost:8000` (dev) / `""` (prod) | Frontend API base URL override |

## API Endpoints

- `GET /health` — Backend, active LLM provider (Ollama/Groq), and RAG index health
- `GET /models` — Model roles, benchmark manifest status, and locally installed Ollama models
- `GET /presets` — 5 curated benchmark email presets
- `POST /classify` & `POST /classify/compare` — Run M1–M4 single or comparative classification
- `POST /analyze/stream` — Streaming analysis endpoint
- `POST /inject` & `GET /injections/examples` — Synthesize and inspect adversarial prompt injections
- `GET /results/summary`, `/results/pilot`, `/results/mistakes`, `/results/confusion`, `/results/mcnemar`, `/results/report` — Precomputed benchmark analytics

## Repository Layout

```text
config/                 Ollama, corpus, and dataset-gate configuration
data/README.md          Data provenance and local-only data notes
data/metadata/          Tracked source and preparation metadata
docs/                   Research specs, data notes, and application screenshots
examples/               Synthetic sample input for offline tooling
experiments/            Research experiment configurations and outputs
frontend/               React 19 + TypeScript + Tailwind + Vite application
models/                 Tracked pre-trained M1 artifact (m1_model.joblib)
prompts/                Versioned model prompts
results/                Aggregate benchmark summaries, reports, and RAG index
scripts/                Dataset preparation and audit scripts
src/api/                FastAPI routes and Pydantic schemas
src/core/               Live M1–M4 inference, domain analyzer, and loaders
src/phishbench/         Offline benchmark pipeline and ONNX RAG retriever
src/ui_utils.py         Compatibility exports backed by src/core/
tests/                  Backend and research test suites
DEPLOYMENT.md           Production deployment guide (Docker, Render, Vercel)
Dockerfile              Unified multi-stage React + FastAPI container build
```

Raw email text, derived email splits, and per-request prediction traces are local-only and are not distributed with this repository.

## Testing

**Backend:**

```bash
pytest -q
```

> Note: `tests/test_a1_generalization_validation.py` validates local-only `data/evaluation/a1_generalization_v1.jsonl` and frozen code hashes when running generalization audits.

**Frontend:**

```bash
cd frontend
npm test -- --run
npm run build
```

## Dataset

The local M1 review split combines:

- **Nazario phishing:** 2,279 raw messages; 2,241 retained after excluding 38 empty or placeholder-body messages.
- **SpamAssassin ham:** 4,150 parsed legitimate emails.

The resulting grouped split contains 6,391 records: 4,881 train, 677 validation, and 833 test. When `models/m1_model.joblib` is unavailable (or `DATA_DIR` is overridden), M1 falls back to training on the **4,881-row training file** at `data/splits/review_seed42/train.jsonl`.

This split is for local review, not an unbiased cross-source evaluation: all legitimate messages come from SpamAssassin and all phishing messages come from Nazario, so source and label are perfectly confounded. The split is not committed because raw email text is local-only.

This is distinct from both the older, highly imbalanced M1 data (37,835 phishing and 85 legitimate examples) and the historical 522-email benchmark test set summarized in [`results/full_benchmark_summary.json`](results/full_benchmark_summary.json). The historical test set and its precomputed metrics must not be interpreted as evaluation on the local review split.

For details on provenance, preparation, licensing, and local-only files, see [`data/README.md`](data/README.md) and [`data/metadata/source_manifest.json`](data/metadata/source_manifest.json).

## Evaluated Methods

- **M1 — TF-IDF + Logistic Regression:** Deterministic classical baseline using up to 10,000 TF-IDF features (with calibrated threshold `tau=0.29` in live scoring). Does not parse or execute embedded instructions.
- **M2 — Zero-Shot LLM (Archived Baseline):** Sends the email directly to the configured LLM with a structured classification prompt.
- **M3 — RAG Combined (Archived Baseline):** Retrieves similar verified email exemplars via ONNX/FAISS similarity and places references, candidate email, and classification task in a single LLM context.
- **M4 — RAG Decoupled / IFSI (Primary Architecture):** Runs Stage 1 prompt-injection detection separately from Stage 2 phishing-only classification enriched with retrieved exemplars and structured sender/domain evidence, combining both signals. This improves injection resilience while increasing false alarms on legitimate security, compliance, or IT messages.

## Key Finding

On the historical 522-email held-out benchmark (`results/full_benchmark_summary.json`), unmarked prompt injection reduced M3 phishing recall to **21.1%** (`0.2105`). M4 recovered recall to **96.1%** (`0.9609`), at a **72.1%** (`0.7208`) false-positive rate on legitimate email, while M1 maintained **91.4%** (`0.9141`) recall and **0.25%** (`0.0025`) FPR on unmarked injections (down from **94.5%** clean recall due to TF-IDF weight shift). This demonstrates an evasion vs. false-alarm tradeoff rather than production-ready autonomous blocking, and reflects the historical benchmark rather than the source-confounded local M1 review split.

## Limitations

- **Small-model scope:** Benchmark evaluations primarily used `qwen2.5:0.5b` (with an `N=50` clean-only pilot on `llama3.2:3b`); live inference defaults to `qwen3.5:4b` (or configured Groq/Ollama models). Larger or differently aligned models may behave differently.
- **Fixed attack templates:** The benchmark evaluates 5 structured attack families. Real attackers may use polymorphic, multi-turn, or novel instructions.
- **Uncalibrated LLM confidence:** LLM confidence values are not calibrated probabilities.
- **Source confounding:** The local review split has one source per label, so it cannot establish source-independent generalization.
- **M4 false-alarm and latency costs:** Injection-first gating can over-flag benign security/IT notices, and two-stage inference requires two LLM calls per email.

This is a research and demonstration system, not a production email gateway. Do not expose an unauthenticated development API directly to the public internet.

## Offline Research Tooling

CLI entry points defined in [`pyproject.toml`](pyproject.toml) (`phishbench-run`, `phishbench-freeze-prompts`, `phishbench-validate`) remain available for offline research and manifest validation workflows, separate from the FastAPI server and React frontend.

## License

The software in this repository is released under the MIT License; see [`LICENSE`](LICENSE). Upstream email datasets retain their own terms and are not redistributed by this project.
