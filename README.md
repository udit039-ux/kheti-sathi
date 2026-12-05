# Kheti Sathi (खेती साथी)

**A bilingual AI farming assistant prototype for farmers in Nepal.**

Kheti Sathi brings crop-problem guidance, weather information, and Kalimati wholesale-market data together in an English and Nepali web app. It combines reference data and conventional software checks with AI-generated responses; it is a buildathon project, not a certified agricultural advisory service.

## What it does

- **Crop guidance:** Looks up crop problems and recommended actions in `data/crop_guide.csv`. Unknown or unmatched cases are referred to a local agriculture office.
- **Weather:** Retrieves forecasts from [Open-Meteo](https://open-meteo.com/) and provides spray/harvest suitability guidance. If the service is unavailable, the API can return an offline baseline rather than a live forecast.
- **Market prices:** Shows the latest available records in the bundled Kalimati market database. These are historical recorded wholesale prices, not live quotes or forecasts.
- **AI assistant:** Uses Gemini when an API key is configured, then attempts a local Ollama model if Gemini is unavailable. A local rule-based response is the final fallback.
- **Safety checks:** Checks prompts and generated replies for a configured set of prohibited/high-hazard pesticide names and some unregistered chemical terms. This is a limited safeguard, not a complete pesticide approval system.
- **Web interface:** React and Vite frontend with English and Nepali UI, chat, diagnosis, weather, and market pages.

## How it is put together

```text
React + Vite web app
        │  /api/v1
        ▼
FastAPI backend ─── Gemini API / local Ollama fallback
        ├────────── crop_guide.csv
        ├────────── Kalimati SQLite database
        └────────── Open-Meteo forecast service

Additional modules: Google ADK agent setup and MCP data tools
```

The web app is served by `kheti_sathi.server`. The repository also contains a Google ADK agent definition (`kheti_sathi/agent.py`) and an MCP data server (`mcp_server/kheti_data.py`); these are separate modules and are not the web server's request router.

## Run locally

### Requirements

- Python with `venv` support
- Node.js `^20.19.0` or `>=22.12.0`
- A Gemini API key for cloud model responses (optional for the local/rule-based fallback)
- Ollama and a locally installed model if you want to use the local LLM fallback

### 1. Configure the backend

From the repository root, create and activate a virtual environment in PowerShell:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install fastapi "uvicorn[standard]" python-dotenv httpx google-genai python-multipart mcp google-adk litellm
Copy-Item .env.example .env
```

Add your Gemini key to `.env` as `GOOGLE_API_KEY` or `GEMINI_API_KEY`. Do not commit `.env` or share your key.

### 2. Build the frontend

```powershell
cd frontend\kheti-sathi-frontend
npm ci
npm run build
cd ..\..
```

### 3. Start the app

From the repository root:

```powershell
python -m uvicorn kheti_sathi.server:app --host 127.0.0.1 --port 8080
```

Open [http://localhost:8080](http://localhost:8080). The API is under `/api/v1`; for example, `/api/v1/health`.

For frontend development with hot reload, start the backend as above, then in a second terminal:

```powershell
cd frontend\kheti-sathi-frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

The frontend `.env` should set `VITE_API_BASE_URL=http://localhost:8080/api/v1`. Open the Vite URL printed in the terminal.

On Unix-like systems, `./run.sh` builds the frontend if needed and starts the backend on port `8080`. It expects the Python environment at `.venv/`.

## Checks

```powershell
cd frontend\kheti-sathi-frontend
npm test
npm run lint
npm run build
cd ..\..
python evals\runner.py
```

The Python evaluation runner checks local data/helper behavior against 20 scenarios; it does not evaluate live Gemini answers or prove end-to-end accuracy.

## Important limitations

- AI responses can be inaccurate. Confirm consequential crop-treatment decisions with a qualified local agriculture technician or the municipality agriculture branch.
- The pesticide scanner uses a finite list and text patterns; it cannot guarantee that every recommendation is approved, safe, or appropriate for a specific crop.
- Market values are the latest records included in the bundled dataset and may be out of date. Check the displayed record date before relying on a price.
- Weather advisories depend on forecast availability and approximate location data; offline responses are not current forecasts.
- Treat photo-based diagnosis and all AI-generated recommendations as experimental. This project has not been independently validated for field use.
- There is no public hosted demo configured in this repository; run it locally using the steps above.

## Team

Group project by:

- Nishant Kushwaha
- Udit Adhikari
- Krishana Kumar Nayak
- Rajendra Bhatta
