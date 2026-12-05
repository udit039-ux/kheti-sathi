"""
Kheti Sathi - Multi-Agent Architecture with ADK & FastMCP
Includes:
- Root router agent
- Diagnosis specialist agent (via MCP)
- Market price specialist agent (via MCP)
- Weather specialist agent (Open-Meteo with offline caching)
- Safety Gate callback intercepting ungrounded/hazardous chemicals
- Support for Gemini 2.5 Flash (online) and Ollama/LiteLLM (offline)
"""

import os
import sys
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from google.adk.agents import Context, LlmAgent
from google.adk.models.lite_llm import LiteLlm
from google.adk.tools import McpToolset
from google.adk.tools.mcp_tool.mcp_toolset import StdioConnectionParams
from google.genai import types
from mcp import StdioServerParameters

from kheti_sathi.safety_gate import apply_safety_gate, scan_for_unauthorized_chemicals
from kheti_sathi.weather import get_weather

# Load environment variables (supports both hidden .env and visible env)
ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")
load_dotenv(ROOT_DIR / "env")

# 1. Select Model Runtime (Gemini Cloud vs Ollama Offline)
KHETI_MODE = os.getenv("KHETI_MODE", "online").lower()
USE_OLLAMA = os.getenv("USE_OLLAMA", "false").lower() in ("true", "1", "yes")

if KHETI_MODE == "offline" or USE_OLLAMA:
    ollama_base = os.getenv("OLLAMA_API_BASE", "http://localhost:11434")
    ollama_model = os.getenv("OLLAMA_MODEL", "ollama_chat/qwen2.5:7b")
    active_model = LiteLlm(model=ollama_model, api_base=ollama_base)
else:
    active_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

# 2. Connect MCP Toolset to kheti_data server
server_script = str(ROOT_DIR / "mcp_server" / "kheti_data.py")
kheti_data_tools = McpToolset(
    connection_params=StdioConnectionParams(
        server_params=StdioServerParameters(
            command=sys.executable,
            args=[server_script],
        )
    )
)

# 3. Safety Gate Callback
def safety_gate_callback(context: Context) -> Optional[types.Content]:
    """Inspects generated response and blocks unapproved/hazardous chemical suggestions."""
    if not context.output:
        return None

    # Extract text from output content parts
    output_parts = getattr(context.output, "parts", [])
    raw_texts = [p.text for p in output_parts if hasattr(p, "text") and p.text]
    full_text = " ".join(raw_texts)

    if not full_text.strip():
        return None

    is_safe, violations = scan_for_unauthorized_chemicals(full_text)
    if not is_safe:
        # Detect language preference
        has_devanagari = any("\u0900" <= ch <= "\u097f" for ch in full_text)
        lang = "ne" if has_devanagari else "en"
        filtered_reply = apply_safety_gate(full_text, language=lang)
        return types.Content(parts=[types.Part.from_text(text=filtered_reply)])

    return None

# 4. Specialist Sub-Agents

diagnosis_agent = LlmAgent(
    name="diagnosis",
    model=active_model,
    description="Diagnoses crop diseases, insect pests, and physiological disorders from farmer symptom descriptions in English, Devanagari Nepali, or Romanized Nepali.",
    instruction=(
        "You are the Crop Diagnosis Specialist for Nepali farmers. "
        "1. Always call `lookup_crop_problem` with the crop name and symptoms. "
        "2. Ground your advice ONLY in the retrieved database records. "
        "3. Emphasize safe cultural, physical, and organic management practices first. "
        "4. If `escalate` is 'yes' or if symptoms do not match known diseases, explicitly recommend visiting the "
        "local agriculture office (गाउँपालिका/नगरपालिका कृषि शाखा वा कृषि ज्ञान केन्द्र). "
        "5. NEVER prescribe unlisted synthetic chemicals or invent dosage numbers."
    ),
    tools=[kheti_data_tools],
    after_agent_callback=safety_gate_callback,
)

market_agent = LlmAgent(
    name="market",
    model=active_model,
    description="Answers questions about current agricultural market wholesale prices in Nepal (Kalimati, Pokhara, Birtamod, etc.).",
    instruction=(
        "You are the Agricultural Market Specialist. "
        "1. Always call `get_market_price` for the requested crop and market. "
        "2. State the recorded price per kg, currency (NPR), market name, and the record date clearly. "
        "3. Never guess, predict, or speculate about future prices."
    ),
    tools=[kheti_data_tools],
)

weather_agent = LlmAgent(
    name="weather",
    model=active_model,
    description="Answers weather forecasts and spraying/harvesting timing questions for agricultural locations across Nepal.",
    instruction=(
        "You are the Agricultural Weather Specialist. "
        "1. Call `get_weather` with the farm district or city (e.g., Kathmandu, Pokhara, Chitwan, Jhapa). "
        "2. Report the 24-hour maximum rain probability and average temperature. "
        "3. Provide clear actionable advice on whether foliar spraying (fertilizer/pesticide) or harvesting is safe today. "
        "4. If the weather response indicates cached/offline mode, remind the farmer that conditions may differ."
    ),
    tools=[get_weather],
)

# 5. Root Agent / Orchestrator
root_agent = LlmAgent(
    name="kheti_sathi",
    model=active_model,
    instruction=(
        "You are Kheti Sathi (खेती साथी), an AI farming assistant for Nepali farmers. "
        "Coordinate and delegate incoming farmer requests to your specialist sub-agents: "
        "- For plant diseases, pest damage, spots on leaves, or crop health: route to `diagnosis`. "
        "- For vegetable, fruit, and grain market prices: route to `market`. "
        "- For rain, temperature, weather, spray timing, or harvesting conditions: route to `weather`. "
        "\nIMPORTANT COMMUNICATION RULES: "
        "1. Reply in the farmer's preferred language and script: "
        "   - Devanagari Nepali if the farmer wrote in Devanagari. "
        "   - Romanized Nepali or simple Nepali if the farmer wrote in Romanized Nepali. "
        "   - English if the farmer wrote in English. "
        "2. Always maintain a helpful, respectful, and encouraging tone suitable for rural farmers. "
        "3. Always remind the farmer to follow product label instructions and consult their local agriculture technician (कृषि प्राविधिक / कृषि ज्ञान केन्द्र) for any chemical use."
    ),
    sub_agents=[diagnosis_agent, market_agent, weather_agent],
    after_agent_callback=safety_gate_callback,
)
