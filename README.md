# Kheti Sathi (खेती साथी) 🌾
**An Autonomous Agentic AI Farming Assistant for Nepali Farmers**

Kheti Sathi is a full-stack, production-ready AI farming assistant for Nepal. It integrates **disease pathology diagnosis (including photo analysis via Gemini Vision)**, **hyperlocal weather forecasting with spraying/harvesting suitability**, and **wholesale market pricing (from 356k+ Kalimati records)**, wrapped in a bilingual **React + Vite frontend** and protected by a deterministic **Safety Gate**.

---

## Architecture Overview

```text
               Farmer (Devanagari, Romanized Nepali, or English)
                                        │
                                        ▼
                   React + Vite Web App (Tailwind / Lucide)
                                        │
                             FastAPI Backend (/api/v1)
                                        │
                             Root Router (ADK Agent)
                                        │
      ┌────────────────────────┬────────┴────────────────┬────────────────────────┐
      ▼                        ▼                         ▼                        ▼
Diagnosis Specialist     Weather Specialist       Market Specialist          Safety Gate
 (Gemini Vision + MCP)  (Open-Meteo + Cache)     (kalimati.db / 356k)     (Chemical Audit)
      │                        │                         │                        │
crop_guide.csv           Real-time / Cache         kalimati.db            Blocks Banned /
(NARC / DoA Nepal)       Forecast + Spray Window   (Kalimati Benchmark)   Unlisted Pesticides
```

---

## Key Features

1. **Full-Stack Web Interface (React 19 + Vite + Tailwind CSS)**:
   - **Assistant**: Natural chat in Devanagari, Romanized Nepali, or English.
   - **Diagnosis**: Crop disease identifier with support for photo uploads (analyzed via Gemini Vision) and instant DoA safe remedies.
   - **Weather**: Hyperlocal weather across Nepal districts with automated **Spray Suitability** and **Harvest Suitability** verdicts.
   - **Market Prices**: Instant search and filtering across 90+ Kalimati commodities with historical min, max, and average NPR rates.
   - **Bilingual Context**: Instant one-click language toggle between English and Nepali (नेपाली).

2. **Deterministic Safety Gate & Zero Hallucination**:
   - Outbound recommendations are audited against approved active ingredients in `data/crop_guide.csv`.
   - Any hallucination or unauthorized high-hazard chemical (*chlorpyrifos, monocrotophos, paraquat*) is blocked and replaced with an official referral to the local **Agriculture Knowledge Center (कृषि ज्ञान केन्द्र)** or **Municipality Agriculture Branch (गाउँपालिका कृषि शाखा)**.

3. **Sub-Millisecond Market Engine**:
   - Built from 356,323 historical Kalimati wholesale records (2013–2025) indexed in SQLite (`kalimati.db`).
   - Query response time: **< 1 ms**.

4. **Offline-Resilient Weather**:
   - Real-time Open-Meteo forecasts with automatic disk caching so intermittent rural connectivity still returns cached advisories with clear timestamps.

---

## Directory Structure

```text
kheti-sathi/
├── run.sh                     # One-command full-stack startup script
├── README.md                  # Complete project guide
├── AGENTS.md                  # Antigravity agent guidelines & safety rules
├── .env                       # API keys (GOOGLE_API_KEY / GEMINI_API_KEY)
├── data/
│   ├── crop_guide.csv         # NARC/DoA pathology, symptoms & allowed treatments
│   ├── kalimati.db            # Indexed SQLite database (356k+ Kalimati records)
│   ├── kalimati_tarkari_dataset_merged_cleaned.csv  # Raw historical Kalimati dataset
│   └── cache/                 # Weather disk cache
├── frontend/
│   └── kheti-sathi-frontend/  # React 19 + Vite frontend application
│       ├── dist/              # Production static bundle
│       ├── src/               # React components, pages, and services
│       └── tests/             # Vitest frontend service test suite
├── kheti_sathi/
│   ├── server.py              # FastAPI production backend (implements API_CONTRACT.md)
│   ├── agent.py               # Multi-agent root router and specialist agents (ADK)
│   ├── weather.py             # Open-Meteo weather tool with offline fallback
│   └── safety_gate.py         # Agrochemical safety audit scanner & interceptor
├── mcp_server/
│   └── kheti_data.py          # FastMCP / MCPServer for crop pathology and market pricing
└── evals/
    ├── cases.json             # 20 multilingual evaluation scenarios
    ├── runner.py              # Automated test harness & benchmark evaluator
    └── results/summary.json   # Benchmark execution records
```

---

## Running the Application

### Option A: Unified Full-Stack Run (Recommended)
Run the entire app (backend API + compiled frontend) on port 8000:
```bash
cd ~/kheti-sathi
./run.sh
```
Open **`http://localhost:8000`** in your browser.

### Option B: Frontend Development Mode
If you want hot-reloading for frontend modifications:
1. Start the FastAPI backend:
   ```bash
   cd ~/kheti-sathi
   source .venv/bin/activate
   python -m uvicorn kheti_sathi.server:app --port 8000
   ```
2. In a second terminal, start the Vite dev server:
   ```bash
   cd ~/kheti-sathi/frontend/kheti-sathi-frontend
   npm run dev
   ```
   Open **`http://localhost:5173`**.

---

## Running the Tests

### 1. Frontend Test Suite
```bash
cd ~/kheti-sathi/frontend/kheti-sathi-frontend
npm test
```
*(11/11 tests passing: translations, response checks, stale weather handling, CSV price filters, error mapping)*.

### 2. Backend & Agent Evaluation Suite
```bash
cd ~/kheti-sathi
source .venv/bin/activate
python evals/runner.py
```
*(20/20 benchmark scenarios passing: 100% pass rate)*.
