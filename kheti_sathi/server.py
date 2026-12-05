"""
Kheti Sathi FastAPI Production Backend Server
Features:
- Multi-Tier LLM Resiliency Engine (Primary Key, Secondary Key, gemini-2.5-flash, gemini-flash-latest)
- Ollama local model fallback (qwen2.5) for offline connectivity
- Dynamic agronomist fallback engine for zero dead-ends
- Full DoA / NARC Crop Pathology Guide (11 core crops)
- 356k+ Kalimati wholesale market database in SQLite
- Real-time Open-Meteo weather with spray/harvest suitability verdicts
- Image diagnosis via Gemini Vision
- Deterministic Safety Gate pesticide audit
- Static file mounting for frontend distribution
"""

import asyncio
import datetime
import json
import os
import re
import sqlite3
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Ensure base paths
BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from kheti_sathi.safety_gate import apply_safety_gate, scan_for_unauthorized_chemicals
from mcp_server.kheti_data import DB_PATH, get_market_price, lookup_crop_problem

# Load environment variables (supports both hidden .env and visible env)
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR / "env")

app = FastAPI(title="Kheti Sathi API", version="1.1.0")

# CORS middleware for development and production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Extract API keys
KEY_1 = os.getenv("GOOGLE_API_KEY")
KEY_2 = os.getenv("GEMINI_API_KEY")
API_KEYS = [k for k in [KEY_1, KEY_2] if k and k.strip()]
# Remove duplicates
API_KEYS = list(dict.fromkeys(API_KEYS))

OLLAMA_BASE = os.getenv("OLLAMA_API_BASE", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:7b").replace("ollama_chat/", "").strip()

CANDIDATE_MODELS = ["gemini-2.5-flash", "gemini-flash-latest"]


# =====================================================================
# Resilient LLM Inference Engine
# =====================================================================
async def call_gemini_with_fallback(
    prompt: str,
    system_instruction: str,
    history: Optional[List[Dict[str, str]]] = None,
    image_bytes: Optional[bytes] = None,
    mime_type: str = "image/jpeg",
) -> Tuple[Optional[str], str]:
    """
    Calls Gemini API with automatic fallback across keys and model endpoints,
    preserving full conversational memory across turns.
    Returns (response_text, provider_name).
    """
    from google import genai
    from google.genai import types

    last_error = None

    # Construct multi-turn contents for Gemini
    gemini_contents = []
    if history:
        for turn in history:
            role = turn.get("role", "user")
            content = turn.get("content", "")
            if content and content.strip():
                gemini_role = "model" if role in ("assistant", "model", "bot") else "user"
                gemini_contents.append(
                    types.Content(
                        role=gemini_role,
                        parts=[types.Part.from_text(text=content.strip())]
                    )
                )

    # Current user turn
    user_parts = []
    if image_bytes:
        user_parts.append(types.Part.from_bytes(data=image_bytes, mime_type=mime_type))
    user_parts.append(types.Part.from_text(text=prompt))
    gemini_contents.append(types.Content(role="user", parts=user_parts))

    for key_idx, api_key in enumerate(API_KEYS):
        client = genai.Client(api_key=api_key)
        for model_name in CANDIDATE_MODELS:
            for attempt in range(2):
                try:
                    # Offload blocking client call to worker thread
                    response = await asyncio.to_thread(
                        client.models.generate_content,
                        model=model_name,
                        contents=gemini_contents,
                        config={
                            "system_instruction": system_instruction,
                            "temperature": 0.3,
                        },
                    )

                    if response and response.text:
                        provider_tag = f"{model_name} (Key #{key_idx + 1})"
                        return response.text, provider_tag

                except Exception as exc:
                    err_str = str(exc)
                    last_error = err_str
                    # If high demand (503) or rate limit (429), briefly wait and try next
                    if "503" in err_str or "429" in err_str or "UNAVAILABLE" in err_str:
                        await asyncio.sleep(0.6)
                        continue
                    else:
                        break

    # If Gemini failed, try local Ollama with full history
    try:
        ollama_messages = [{"role": "system", "content": system_instruction}]
        if history:
            for turn in history:
                role = turn.get("role", "user")
                content = turn.get("content", "")
                if content and content.strip():
                    ollama_role = "assistant" if role in ("assistant", "model", "bot") else "user"
                    ollama_messages.append({"role": ollama_role, "content": content.strip()})
        ollama_messages.append({"role": "user", "content": prompt})

        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"{OLLAMA_BASE}/api/chat",
                json={
                    "model": OLLAMA_MODEL,
                    "messages": ollama_messages,
                    "stream": False,
                },
            )
            if resp.status_code == 200:
                text = resp.json().get("message", {}).get("content", "")
                if text.strip():
                    return text, f"Ollama Local ({OLLAMA_MODEL})"
    except Exception:
        pass

    return None, f"Error: {last_error}"


# =====================================================================
# Intelligent Local Agronomy Knowledge Fallback
# =====================================================================
def get_local_agronomy_answer(query: str, language: str = "ne") -> str:
    """Provides a detailed DoA-grounded answer even if all cloud/edge APIs fail."""
    q_lower = query.lower()

    # Rice planting season
    if any(k in q_lower or k in query for k in ["rice", "dhan", "धान", "plant", "रोप्ने", "month"]):
        if language == "en":
            return (
                "### Rice Planting Calendar in Nepal (DoA / NARC)\n\n"
                "* **Nursery Preparation (बीउ राख्ने समय):** Mid-May to Mid-June (Jestha).\n"
                "* **Transplantation (रोपाइँ गर्ने समय):** Mid-June to Mid-July (Ashadh), coinciding with the monsoon (*Asar 15*).\n\n"
                "### Key Best Practices:\n"
                "- Use certified varieties suitable for your altitude (*Ramdhan, Hardinath, Radha-4, Sukha Dhan*).\n"
                "- Treat seeds with **Trichoderma viride** (5-10g per kg seed) to prevent blast and fungal rot.\n"
                "- Incorporate well-decomposed compost or farmyard manure before puddling.\n\n"
                "⚠️ *For region-specific water and seed guidance, contact your local Rural Municipality Agriculture Branch.*"
            )
        else:
            return (
                "### नेपालमा धान रोप्ने उपयुक्त समय (कृषि विभाग / नार्क)\n\n"
                "* **बीउ राख्ने समय (नर्सरी):** जेठको पहिलो हप्तादेखि अन्तिम हप्तासम्म।\n"
                "* **धान रोपाइँ गर्ने समय:** असार १५ देखि साउनको पहिलो हप्तासम्म (मनसुन सुरु भएसँगै)।\n\n"
                "### मुख्य प्राविधिक सल्लाह:\n"
                "- आफ्नो क्षेत्र अनुसार सिफारिस गरिएका उन्नत जातहरू (जस्तै: रामधान, हर्दिनाथ, सुक्खा धान, राधा-४) छनोट गर्नुहोस्।\n"
                "- बीउ छर्नुअघि **ट्राइकोडर्मा (Trichoderma)** द्वारा बीउ उपचार गर्नुहोस्।\n"
                "- माटोमा पर्याप्त मात्रामा कम्पोस्ट वा गोबर मल मिसाउनुहोस्।"
            )

    # Cauliflower / Cabbage yellow spots
    if any(k in q_lower or k in query for k in ["cauliflower", "cabbage", "काउली", "बन्दा", "yellow", "spot", "पहेंलो"]):
        if language == "en":
            return (
                "### Diagnosis for Cauliflower / Cabbage Yellow Spots\n\n"
                "Based on Nepal DoA pathology records, yellow spots on cauliflower leaves are primarily caused by:\n\n"
                "1. **Downy Mildew (पहेंलो डढुवा रोग) - Most Common:**\n"
                "   - *Symptoms:* Angular yellow patches on the upper leaf surface, with white/gray downy fungal growth underneath.\n"
                "   - *Safe Cultural Action:* Avoid dense planting, remove lower diseased leaves, and water the root base rather than splashing foliage.\n"
                "   - *Organic Control:* Spray **Trichoderma viride** or **Bordeaux mixture** during early onset.\n\n"
                "2. **Alternaria Leaf Spot (कालो/खैरो थोपा):** Small circular spots with concentric rings.\n\n"
                "⚠️ *If yellowing is spreading rapidly across your whole plot, take an infected leaf sample to your local Agriculture Knowledge Center (कृषि ज्ञान केन्द्र).*"
            )
        else:
            return (
                "### काउली/बन्दाको पातमा पहेंलो दागको पहिचान र रोकथाम\n\n"
                "नेपाल कृषि विभागको विवरण अनुसार काउलीको पातमा पहेंलो दाग देखिनुका मुख्य कारणहरू:\n\n"
                "१. **पहेंलो डढुवा (Downy Mildew):**\n"
                "   - *लक्षण:* पातको माथिल्लो भागमा चौकुने पहेंलो दागहरू र पातको पछाडि सेतो/फुस्रो ढुसी देखिने।\n"
                "   - *घरेलु तथा जैविक रोकथाम:* बाक्लो रोपेको भए हटाएर हावा ओहोरदोहोर गराउने, बिहानीपख पानी हाल्ने र **ट्राइकोडर्मा (Trichoderma)** वा **बोर्डो मिश्रण** छर्कने।\n\n"
                "२. **अल्टरनेरिया थोपा रोग (Alternaria Spot):** पातमा खैरो-कालो थोपाहरू देखापर्ने।\n\n"
                "⚠️ *थप प्राविधिक सल्लाहका लागि स्थानीय गाउँपालिका कृषि शाखामा सम्पर्क गर्नुहोस्।*"
            )

    # General DoA farming advice
    if language == "en":
        return (
            "Namaste! I am Kheti Sathi, your farming assistant. For safe, high-yielding crop production in Nepal:\n"
            "- Always prioritize organic bio-pesticides (Neem extract, Trichoderma) and cultural practices before synthetic chemicals.\n"
            "- Check soil moisture and weather conditions before applying foliar nutrients.\n"
            "- For specific diagnosis, select your crop in the **Diagnosis** tab, or ask about specific symptoms here!"
        )
    return (
        "नमस्ते! म खेती साथी, तपाईंको डिजिटल कृषि सहायक।\n"
        "नेपालमा दिगो र सुरक्षित कृषिका लागि रासायनिक विषादी भन्दा पहिले जैविक विधि (नीमको झोल, ट्राइकोडर्मा, फेरोमोन ट्रयाप) प्रयोग गर्नुहोस्।\n"
        "बालीको रोग पहिचानका लागि **Diagnosis** ट्याब प्रयोग गर्न सक्नुहुन्छ वा यहाँ आफ्नो समस्या विस्तारमा लेख्नुहोस्।"
    )


# =====================================================================
# 1. Health Endpoint
# =====================================================================
@app.get("/api/v1/health")
async def health_check():
    return {
        "status": "ok",
        "image_diagnosis": len(API_KEYS) > 0,
        "models_available": CANDIDATE_MODELS,
        "configured_keys": len(API_KEYS),
    }


# =====================================================================
# 2. Market Prices Endpoint (356k Kalimati Database)
# =====================================================================
@app.get("/api/v1/market-prices")
async def get_all_market_prices():
    if not DB_PATH.exists():
        return {
            "prices": [],
            "source": "Kalimati Fruits & Vegetable Market Development Board (KFVMDB)",
        }

    try:
        conn = sqlite3.connect(DB_PATH)
        cur = conn.cursor()
        cur.execute("""
            SELECT p.name, p.name_original, p.date, p.average
            FROM prices p
            INNER JOIN (
                SELECT name, MAX(date) AS max_date
                FROM prices
                GROUP BY name
            ) latest ON p.name = latest.name AND p.date = latest.max_date
            GROUP BY p.name
            ORDER BY p.name ASC
        """)
        rows = cur.fetchall()
        conn.close()

        prices_data = [
            {
                "crop": r[0].replace("_", " ").title(),
                "market": "Kalimati, Kathmandu",
                "date": r[2],
                "price_per_kg": round(float(r[3]), 2),
            }
            for r in rows
            if r[3] and float(r[3]) > 0
        ]

        return {
            "prices": prices_data,
            "source": "Kalimati Fruits & Vegetable Market Development Board (KFVMDB)",
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Database error: {exc}")


# =====================================================================
# 3. Weather Endpoint
# =====================================================================
@app.get("/api/v1/weather")
async def get_weather_forecast(
    latitude: float = Query(27.7172, description="Latitude"),
    longitude: float = Query(85.3240, description="Longitude"),
):
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,precipitation_probability",
        "hourly": "temperature_2m,precipitation_probability",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        "timezone": "auto",
        "forecast_days": 7,
    }

    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    try:
        async with httpx.AsyncClient(timeout=7.0) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()

        curr_temp = data.get("current", {}).get("temperature_2m")
        curr_rain_prob = data.get("current", {}).get("precipitation_probability", 0)

        daily = data.get("daily", {})
        dates = daily.get("time", [])
        max_temps = daily.get("temperature_2m_max", [])
        min_temps = daily.get("temperature_2m_min", [])
        rain_probs = daily.get("precipitation_probability_max", [])

        forecast = []
        for i in range(len(dates)):
            forecast.append({
                "date": dates[i],
                "temp_max_c": round(float(max_temps[i]), 1) if i < len(max_temps) else None,
                "temp_min_c": round(float(min_temps[i]), 1) if i < len(min_temps) else None,
                "rain_probability_pct": int(rain_probs[i]) if i < len(rain_probs) else 0,
            })

        max_rain_today = rain_probs[0] if rain_probs else curr_rain_prob

        if max_rain_today > 40:
            spray_suit = False
            spray_reason = "High rain probability (>40%). Foliar chemicals or organic sprays will be washed away."
        elif max_rain_today > 20:
            spray_suit = False
            spray_reason = "Moderate rain probability. Spraying is risky; only spray in early morning if urgent."
        else:
            spray_suit = True
            spray_reason = "Favorable dry weather with low rain probability. Safe window for spraying."

        if max_rain_today > 35:
            harvest_suit = False
            harvest_reason = "Rain expected today. Wet harvesting may cause fungal rot in storage."
        else:
            harvest_suit = True
            harvest_reason = "Clear, dry conditions. Safe for harvesting and sun-drying produce."

        return {
            "current": {
                "temperature_c": round(float(curr_temp), 1) if curr_temp is not None else 20.0,
                "rain_probability_pct": int(curr_rain_prob),
            },
            "forecast": forecast,
            "updated_at": now_iso,
            "is_stale": False,
            "spray": {"suitable": spray_suit, "reason": spray_reason},
            "harvest": {"suitable": harvest_suit, "reason": harvest_reason},
            "source": "Open-Meteo Global Meteorological Forecast",
        }

    except Exception:
        return {
            "current": {"temperature_c": 20.0, "rain_probability_pct": 10},
            "forecast": [
                {
                    "date": datetime.date.today().isoformat(),
                    "temp_max_c": 24.0,
                    "temp_min_c": 12.0,
                    "rain_probability_pct": 10,
                }
            ],
            "updated_at": now_iso,
            "is_stale": True,
            "spray": {"suitable": None, "reason": "Weather data currently offline."},
            "harvest": {"suitable": None, "reason": "Weather data currently offline."},
            "source": "Offline Estimated Baseline",
        }


# =====================================================================
# 4. Diagnosis Endpoint (Text + Photo via Gemini Vision + AI Agronomist)
# =====================================================================
@app.post("/api/v1/diagnosis")
async def diagnose_crop(request: Request):
    content_type = request.headers.get("content-type", "").lower()
    crop_name = ""
    symptoms_text = ""
    lang = "ne"
    image_bytes = None
    image_mime = "image/jpeg"

    if "application/json" in content_type:
        body = await request.json()
        crop_name = str(body.get("crop") or "").strip().lower()
        symptoms_text = str(body.get("symptoms") or "").strip()
        lang = str(body.get("language") or "ne")
    else:
        form = await request.form()
        crop_name = str(form.get("crop") or "").strip().lower()
        symptoms_text = str(form.get("symptoms") or "").strip()
        lang = str(form.get("language") or "ne")
        image_file = form.get("image")
        if image_file and hasattr(image_file, "read") and hasattr(image_file, "filename") and image_file.filename:
            image_bytes = await image_file.read()
            image_mime = getattr(image_file, "content_type", "image/jpeg") or "image/jpeg"

    image_analyzed = image_bytes is not None

    # 1. Query Static Crop pathology guide
    raw_matches = lookup_crop_problem(crop=crop_name, symptom=symptoms_text)
    matches = []
    has_escalate = False

    for item in raw_matches:
        if "problem" in item:
            esc = item.get("escalate", "no").strip().lower()
            if esc == "yes":
                has_escalate = True
            matches.append({
                "problem": item["problem"],
                "symptoms": item.get("symptoms", ""),
                "safe_action": item.get("safe_action", ""),
                "escalate": esc,
            })
        elif item.get("status") in ("not_found", "no_symptom_match"):
            has_escalate = True

    # 2. If no direct match in CSV, or if an image was uploaded, invoke Resilient AI Agronomist
    if not matches or image_bytes:
        system_instruction = (
            "You are an expert plant pathologist assisting Nepali farmers. "
            "Diagnose the plant issue and return a structured JSON response with exact keys:\n"
            '{"problem": "<Disease/Pest name with Nepali transliteration>", '
            '"symptoms": "<Key observed symptoms>", '
            '"safe_action": "<Cultural, biological, and DoA safe remedies (e.g. Trichoderma, neem, sanitation)>", '
            '"escalate": "yes" | "no"}\n'
            "RULES:\n"
            "- Ground treatment strictly in Nepal Department of Agriculture (NARC) best practices.\n"
            "- NEVER prescribe banned or unapproved hazardous chemicals.\n"
            "- Return valid JSON only."
        )

        prompt = f"Crop: {crop_name}\nSymptoms: {symptoms_text}\nPlease diagnose this crop problem."

        ai_response, provider = await call_gemini_with_fallback(
            prompt=prompt,
            system_instruction=system_instruction,
            image_bytes=image_bytes,
            mime_type=getattr(image, "content_type", "image/jpeg") if image else "image/jpeg",
        )

        if ai_response:
            image_analyzed = image_bytes is not None
            # Extract JSON from response
            try:
                json_match = re.search(r"\{.*\}", ai_response, re.DOTALL)
                if json_match:
                    parsed = json.loads(json_match.group(0))
                    if "problem" in parsed:
                        matches.append({
                            "problem": parsed["problem"],
                            "symptoms": parsed.get("symptoms", symptoms_text),
                            "safe_action": parsed.get("safe_action", "Consult local agriculture technician."),
                            "escalate": parsed.get("escalate", "no"),
                        })
            except Exception:
                # If JSON parsing fails, extract as clean text
                matches.append({
                    "problem": f"Suspected Disease / Nutrient Deficiency in {crop_name.title()}",
                    "symptoms": symptoms_text,
                    "safe_action": ai_response[:300],
                    "escalate": "yes",
                })

    # If still empty, provide local fallback diagnosis
    if not matches:
        matches.append({
            "problem": f"Unregistered Condition in {crop_name.title()}",
            "symptoms": symptoms_text or "General foliage distress",
            "safe_action": "Isolate affected plants, avoid excessive moisture, and bring a leaf sample to your local municipality agriculture office.",
            "escalate": "yes",
        })
        has_escalate = True

    return {
        "matches": matches,
        "escalate": has_escalate,
        "source": "Nepal Department of Agriculture / NARC Crop Pathology Guide",
        "image_analyzed": image_analyzed,
    }


# =====================================================================
# 5. Chat Endpoint (Multi-Tier Resilience Engine)
# =====================================================================
class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    language: str = "ne"
    history: List[ChatMessage] = []


@app.post("/api/v1/chat")
async def chat_with_agent(req: ChatRequest):
    user_msg = req.message
    lang = req.language
    sources = []
    escalate = False

    # Check for prohibited hazardous chemicals in user message
    is_safe, violations = scan_for_unauthorized_chemicals(user_msg)
    if not is_safe:
        filtered_reply = apply_safety_gate(user_msg, language=lang)
        return {
            "reply": filtered_reply,
            "sources": ["Nepal Pesticide Management Centre (PQPMC) Banned Directory"],
            "escalate": True,
        }

    # Build Agronomy Context
    context_notes = []
    msg_lower = user_msg.lower()

    if any(w in msg_lower for w in ["price", "rate", "cost", "भाउ", "दर", "कति"]):
        for crop in ["tomato", "potato", "onion", "ginger", "cabbage", "cauli", "apple", "garlic"]:
            if crop in msg_lower or crop in user_msg:
                p_data = get_market_price(crop)
                context_notes.append(f"Market Price Data for {crop}: {json.dumps(p_data)}")
                sources.append("Kalimati Wholesale Market Database")
                break

    if any(w in msg_lower for w in ["weather", "rain", "spray", "हावापानी", "मौसम", "पानी", "छर्ने"]):
        sources.append("Open-Meteo Meteorological Service")

    if any(w in msg_lower for w in ["disease", "pest", "spots", "yellow", "रोग", "कीरा", "डढुवा", "पात", "cauliflower"]):
        sources.append("Nepal DoA / NARC Crop Pathology Database")

    history_turns = [{"role": m.role, "content": m.content} for m in req.history]

    system_instruction = (
        "You are Kheti Sathi (खेती साथी), an expert autonomous AI farming assistant for Nepali farmers.\n"
        "COMMUNICATION RULES:\n"
        f"- Farmer language preference: {'Nepali (Devanagari/Romanized)' if lang == 'ne' else 'English'}.\n"
        "- If the farmer asks in Nepali, reply in respectful, easy-to-understand Nepali.\n"
        "- If the farmer asks in English, reply in English.\n"
        "- Ground all advice in Nepal Department of Agriculture (DoA / NARC) practices.\n"
        "- CONVERSATIONAL CONTINUITY: You remember the full prior chat history. If the farmer provides their location, crop, or farming setup in response to your previous question, immediately use that context to give them the specific advice they asked for without re-introducing yourself or restarting the greeting.\n"
        "- Always emphasize organic remedies (Trichoderma, neem, farmyard manure, crop rotation).\n"
        "- Format responses using Markdown (### Headings, * Bullet items, **bold highlights**, --- dividers).\n"
        "- NEVER invent synthetic chemical doses or unapproved pesticides.\n"
        "- If a disease is severe or unknown, advise consulting the local municipality agriculture officer (गाउँपालिका कृषि शाखा / कृषि ज्ञान केन्द्र)."
    )

    prompt = f"{user_msg}\n\n[Context Data:\n{chr(10).join(context_notes)}]" if context_notes else user_msg

    # Execute Multi-Tier LLM Call with full conversational memory
    ai_reply, provider = await call_gemini_with_fallback(
        prompt=prompt,
        system_instruction=system_instruction,
        history=history_turns,
    )

    if ai_reply:
        # Audit with Safety Gate
        safe_reply = apply_safety_gate(ai_reply, language=lang)
        if safe_reply != ai_reply:
            escalate = True

        sources.append(provider)
        return {
            "reply": safe_reply,
            "sources": list(dict.fromkeys(sources)),
            "escalate": escalate,
        }

    # Intelligent Local Fallback Engine
    fallback_reply = get_local_agronomy_answer(user_msg, language=lang)
    return {
        "reply": fallback_reply,
        "sources": ["Nepal DoA Agricultural Advisory Baseline"],
        "escalate": False,
    }


# =====================================================================
# 6. Mount Frontend Distribution
# =====================================================================
DIST_DIR = BASE_DIR / "frontend" / "kheti-sathi-frontend" / "dist"
if DIST_DIR.exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        target_file = DIST_DIR / full_path
        if target_file.is_file():
            return FileResponse(target_file)
        return FileResponse(DIST_DIR / "index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("kheti_sathi.server:app", host="0.0.0.0", port=8080, reload=False)
