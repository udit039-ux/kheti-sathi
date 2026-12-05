"""
Kheti Data MCP Server
Serves crop pathology and market price data via Model Context Protocol (MCP).
Powered by:
- DoA / NARC Crop Pathology Guide (crop_guide.csv)
- Kalimati Fruits & Vegetables Market Database (356k+ records in kalimati.db / CSV)
"""

import csv
import sqlite3
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    from mcp.server.mcpserver import MCPServer
    mcp = MCPServer("kheti-data")
except ImportError:
    from mcp.server.fastmcp import FastMCP
    mcp = FastMCP("kheti-data")

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DATA_DIR / "kalimati.db"
CSV_PATH = DATA_DIR / "kalimati_tarkari_dataset_merged_cleaned.csv"

# Comprehensive Nepali / English crop aliases
CROP_ALIASES = {
    "tamatar": "tomato",
    "golbheda": "tomato",
    "golbhenda": "tomato",
    "गोलभेंडा": "tomato",
    "टमाटर": "tomato",
    "aalu": "potato",
    "alu": "potato",
    "आलु": "potato",
    "pyaj": "onion",
    "pyaz": "onion",
    "प्याज": "onion",
    "banda": "cabbage",
    "bandagobi": "cabbage",
    "बन्दा": "cabbage",
    "kauli": "cauli",
    "cauliflower": "cauli",
    "काउली": "cauli",
    "brocauli": "brocauli",
    "broccoli": "brocauli",
    "ब्रोकाउली": "brocauli",
    "aduwa": "ginger",
    "अदुवा": "ginger",
    "lasun": "garlic",
    "लसुन": "garlic",
    "bhindi": "okara",
    "okra": "okara",
    "भिन्डी": "okara",
    "karela": "bitter_gourd",
    "करेला": "bitter_gourd",
    "lauka": "bottle_gourd",
    "लौका": "bottle_gourd",
    "ghiraula": "sponge_gourd",
    "घिरौला": "sponge_gourd",
    "parwal": "pointed_gourd",
    "परवर": "pointed_gourd",
    "farsi": "pumpkin",
    "फर्सी": "pumpkin",
    "mula": "raddish",
    "radish": "raddish",
    "मुला": "raddish",
    "gajar": "carrot",
    "गाजर": "carrot",
    "bhenta": "brinjal",
    "bhanta": "brinjal",
    "eggplant": "brinjal",
    "भन्टा": "brinjal",
    "saag": "spinach_leaf",
    "पालुङ्गो": "spinach_leaf",
    "रायो": "brd_leaf_mustard",
    "rayo": "brd_leaf_mustard",
    "tama": "bamboo_shoot",
    "तामा": "bamboo_shoot",
    "gundruk": "gundruk",
    "गुन्द्रुक": "gundruk",
    "chilli": "chilli",
    "khursani": "chilli",
    "खुर्सानी": "chilli",
    "kankro": "cucumber",
    "काँक्रो": "cucumber",
    "makai": "maize",
    "म paradeकै": "maize",
    "मक्कै": "maize",
    "मकै": "maize",
    "simi": "bean",
    "सिमी": "bean",
    "kerau": "peas",
    "केराउ": "peas",
    "bodi": "cow_pea",
    "बोडी": "cow_pea",
    "dhan": "rice",
    "धान": "rice",
}


def _normalize_crop_name(name: str) -> str:
    cleaned = name.strip().lower()
    return CROP_ALIASES.get(cleaned, cleaned)


@mcp.tool()
def lookup_crop_problem(crop: str, symptom: str = "") -> List[Dict[str, Any]]:
    """
    Find known diseases, pests, and safe treatment entries for a crop matching symptoms.
    
    Args:
        crop: Crop name in English, Romanized Nepali, or Devanagari (e.g., 'tomato', 'tamatar', 'गोलभेंडा').
        symptom: Observed symptom or disease sign (e.g. 'yellow spots', 'डढुवा', 'borer', 'holes').
                 If left empty, all registered problems for the crop are returned.
    
    Returns:
        List of matching diagnosis records containing symptoms, safe actions, permitted remedies, and escalation flags.
    """
    target_crop = _normalize_crop_name(crop)
    guide_path = DATA_DIR / "crop_guide.csv"
    if not guide_path.exists():
        return [{"error": f"Crop guide database not found at {guide_path}"}]

    with open(guide_path, mode="r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        crop_rows = [r for r in reader if _normalize_crop_name(r["crop"]) == target_crop]

    if not crop_rows:
        return [{
            "status": "not_found",
            "message": f"No entry found for crop '{crop}'. Please escalate to the local agriculture office (कृषि शाखा / ज्ञान केन्द्र).",
            "escalate": "yes",
        }]

    if not symptom or not symptom.strip():
        return crop_rows

    query = symptom.strip().lower()
    matches = []
    for row in crop_rows:
        symptoms_text = (row.get("symptoms", "") + " " + row.get("problem", "")).lower()
        if any(term in symptoms_text for term in query.split()):
            matches.append(row)

    if not matches:
        return [{
            "status": "no_symptom_match",
            "message": f"Symptoms '{symptom}' for '{crop}' did not match registered diseases. Consult the local agriculture office.",
            "available_known_problems": [r["problem"] for r in crop_rows],
            "escalate": "yes",
        }]

    return matches


@mcp.tool()
def get_market_price(crop: str, market: str = "Kalimati") -> Dict[str, Any]:
    """
    Return the latest recorded wholesale market price (min, max, average) for a crop in Kalimati, Kathmandu.
    
    Args:
        crop: Crop name in English, Romanized Nepali, or Devanagari (e.g., 'potato', 'aalu', 'आलु', 'tomato', 'onion').
        market: Target market name (defaults to 'Kalimati').
    """
    target_crop = _normalize_crop_name(crop)

    # 1. Preferred Fast Path: Query indexed SQLite DB
    if DB_PATH.exists():
        try:
            conn = sqlite3.connect(DB_PATH)
            cur = conn.cursor()
            # Fetch latest date for this crop
            cur.execute("SELECT MAX(date) FROM prices WHERE name = ? OR name_original LIKE ?", (target_crop, f"%{target_crop}%"))
            latest_date_row = cur.fetchone()
            latest_date = latest_date_row[0] if latest_date_row and latest_date_row[0] else None

            if not latest_date:
                conn.close()
                return {"error": f"No Kalimati market records found for crop '{crop}'."}

            cur.execute(
                "SELECT name_original, date, minimum, maximum, average, unit FROM prices WHERE (name = ? OR name_original LIKE ?) AND date = ?",
                (target_crop, f"%{target_crop}%", latest_date)
            )
            rows = cur.fetchall()
            conn.close()

            if not rows:
                return {"error": f"No price entries found for '{crop}'."}

            avg_price = round(sum(r[4] for r in rows) / len(rows), 2)
            min_price = min(r[2] for r in rows)
            max_price = max(r[3] for r in rows)
            unit = rows[0][5]

            varieties = [
                {
                    "variety": r[0],
                    "min_price": r[2],
                    "max_price": r[3],
                    "average_price": r[4],
                }
                for r in rows
            ]

            return {
                "crop": target_crop,
                "query_crop": crop,
                "market": "Kalimati Fruits & Vegetable Market, Kathmandu",
                "date": latest_date,
                "average_price_per_kg": avg_price,
                "min_price_per_kg": min_price,
                "max_price_per_kg": max_price,
                "unit": unit,
                "currency": "NPR",
                "varieties": varieties,
            }
        except Exception as e:
            # Fall through to CSV fallback
            pass

    # 2. Fallback: Query raw CSV
    if not CSV_PATH.exists():
        return {"error": "Price database not found."}

    matching = []
    with open(CSV_PATH, mode="r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            if r["name"] == target_crop or target_crop in r["name_original"]:
                matching.append(r)

    if not matching:
        return {"error": f"No price data available for crop '{crop}'."}

    latest_date = max(m["date"] for m in matching)
    latest_rows = [m for m in matching if m["date"] == latest_date]

    avg_price = round(sum(float(m["average"]) for m in latest_rows) / len(latest_rows), 2)
    min_price = min(float(m["minimum"]) for m in latest_rows)
    max_price = max(float(m["maximum"]) for m in latest_rows)

    return {
        "crop": target_crop,
        "query_crop": crop,
        "market": "Kalimati Fruits & Vegetable Market, Kathmandu",
        "date": latest_date,
        "average_price_per_kg": avg_price,
        "min_price_per_kg": min_price,
        "max_price_per_kg": max_price,
        "unit": "kg",
        "currency": "NPR",
    }


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--test":
        print("Testing lookup_crop_problem:")
        print(lookup_crop_problem("tamatar", "डढुवा"))
        print("\nTesting get_market_price with Kalimati dataset:")
        print(get_market_price("आलु"))
        print("\nTesting get_market_price for tomato:")
        print(get_market_price("golbheda"))
    else:
        mcp.run()
