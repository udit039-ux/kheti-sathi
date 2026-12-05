# Kheti Sathi (खेती साथी) - Agent Workflow & Architecture Rules

## 1. Project Purpose
Kheti Sathi is an agentic AI assistant engineered for Nepali farmers. It solves three critical rural challenges:
1. **Crop Pathology Diagnosis**: Identifies crop diseases and insect pests, recommending organic, cultural, and approved DoA practices.
2. **Weather-Informed Agronomy**: Checks precipitation and temperature before advising farmers to spray foliar nutrients or harvest.
3. **Transparent Market Pricing**: Retrieves benchmark wholesale commodity rates (Kalimati, Pokhara, Birtamod) to prevent middleman exploitation.

---

## 2. Architecture Layers
1. **Single-Agent Loop**: Google ADK (`LlmAgent`) core agent with integrated `get_weather` tool.
2. **MCP Data Connector**: FastMCP / MCPServer (`mcp_server/kheti_data.py`) serving `crop_guide.csv` and `prices.csv` via stdio protocol.
3. **Specialist Multi-Agent System**:
   - `diagnosis`: Queries pathology DB, prioritizes organic controls, escalates to local agriculture offices (`कृषि ज्ञान केन्द्र / कृषि शाखा`).
   - `market`: Queries real-time prices; strictly reports recorded rates without speculation.
   - `weather`: Queries Open-Meteo with local disk caching for offline resilience.
   - `safety_gate`: Audits all outbound replies to block unapproved or hazardous agrochemicals.
   - `kheti_sathi` (Root): Dispatches farmer prompts to the appropriate specialist and enforces bilingual output.
4. **Offline Edge Fallback**: Runs with `gemini-2.5-flash` when connected, or `LiteLlm(model="ollama_chat/qwen2.5:7b")` for offline rural deployments.

---

## 3. Strict Coding & Safety Constraints
- **Zero Chemical Hallucination**: Never prescribe unlisted chemical names, brand names, or chemical doses. All chemical mentions must strictly match approved active ingredients in `crop_guide.csv`.
- **Mandatory Escalation**: Any unknown disease, severe blight, or viral outbreak must advise visiting the local municipality agriculture branch.
- **Language Fidelity**: Respect the farmer's script:
  - Devanagari Nepali input -> Devanagari Nepali output.
  - Romanized Nepali input -> Romanized or plain Nepali output.
  - English input -> English output.
- **Type Annotations & Docstrings**: Every tool and function must have explicit type hints and detailed docstrings.
