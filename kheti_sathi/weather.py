"""
Weather service tool for Kheti Sathi using Open-Meteo API.
Includes local caching for offline resilience in rural Nepal areas.
"""

import json
import os
import time
from pathlib import Path
from typing import Any, Dict, Optional, Union
import httpx

CACHE_DIR = Path(__file__).parent.parent / "data" / "cache"
CACHE_FILE = CACHE_DIR / "weather_cache.json"

# Common agricultural regions in Nepal with their approximate coordinates
NEPAL_LOCATIONS = {
    "kathmandu": (27.7172, 85.3240),
    "lalitpur": (27.6644, 85.3188),
    "bhaktapur": (27.6710, 85.4298),
    "pokhara": (28.2096, 83.9856),
    "chitwan": (27.5291, 84.3542),
    "bharatpur": (27.6833, 84.4333),
    "birtamod": (26.6333, 87.9833),
    "jhapa": (26.6333, 87.9833),
    "biratnagar": (26.4525, 87.2718),
    "nepalgunj": (28.0500, 81.6167),
    "dhangadhi": (28.6833, 80.6000),
    "surkhet": (28.6000, 81.6333),
    "butwal": (27.7000, 83.4500),
    "dhankuta": (26.9833, 87.3333),
    "mustang": (28.7833, 83.7333),
}


def _ensure_cache_dir():
    CACHE_DIR.mkdir(parents=True, exist_ok=True)


def _load_cache() -> Dict[str, Any]:
    _ensure_cache_dir()
    if CACHE_FILE.exists():
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}


def _save_cache(cache_data: Dict[str, Any]):
    _ensure_cache_dir()
    try:
        with open(CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(cache_data, f, indent=2)
    except Exception:
        pass


def get_weather(location_or_lat: Union[str, float] = 27.7172, longitude: Optional[float] = None) -> Dict[str, Any]:
    """
    Return the next 24 hours' maximum rain probability and average temperature for a farm location in Nepal.
    Accepts a district/city name in Nepal (e.g. 'Kathmandu', 'Pokhara', 'Chitwan') or coordinates (latitude, longitude).
    Provides offline cached data if internet connection is down.
    """
    resolved_name = "Custom Location"
    lat = 27.7172
    lon = 85.3240

    if isinstance(location_or_lat, str):
        loc_key = location_or_lat.strip().lower()
        if loc_key in NEPAL_LOCATIONS:
            lat, lon = NEPAL_LOCATIONS[loc_key]
            resolved_name = location_or_lat.title()
        else:
            # Fallback default Kathmandu
            lat, lon = NEPAL_LOCATIONS["kathmandu"]
            resolved_name = f"{location_or_lat} (Estimated from Central Nepal)"
    elif isinstance(location_or_lat, (int, float)):
        lat = float(location_or_lat)
        lon = float(longitude) if longitude is not None else 85.3240
        resolved_name = f"Coordinates ({lat:.2f}, {lon:.2f})"

    cache_key = f"{lat:.3f}_{lon:.3f}"
    cache = _load_cache()

    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lat,
        "longitude": lon,
        "hourly": "precipitation_probability,temperature_2m",
        "forecast_days": 1,
    }

    try:
        with httpx.Client(timeout=6.0) as client:
            resp = client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()["hourly"]

            precip_prob = max(data.get("precipitation_probability", [0]))
            temps = data.get("temperature_2m", [20.0])
            avg_temp = round(sum(temps) / max(len(temps), 1), 1)

            # Spray recommendation
            if precip_prob > 40:
                spray_advice = "Avoid spraying: High rain probability will wash away foliar sprays and pesticides."
            elif precip_prob > 20:
                spray_advice = "Caution: Moderate chance of rain. Spray only in morning if urgently needed."
            else:
                spray_advice = "Favorable: Low chance of rain. Good window for foliar feeding or safe spraying."

            result = {
                "location": resolved_name,
                "latitude": lat,
                "longitude": lon,
                "max_rain_probability_pct": precip_prob,
                "avg_temp_c": avg_temp,
                "spray_recommendation": spray_advice,
                "is_cached": False,
                "timestamp": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
            }

            cache[cache_key] = result
            _save_cache(cache)
            return result

    except Exception as exc:
        # Offline fallback to cache
        if cache_key in cache:
            cached_result = dict(cache[cache_key])
            cached_result["is_cached"] = True
            cached_result["notice"] = (
                f"OFFLINE MODE: No internet connection. Returning cached weather recorded at {cached_result.get('timestamp')}. "
                "Current conditions may differ."
            )
            return cached_result
        
        # If not in cache, fallback gracefully
        return {
            "location": resolved_name,
            "max_rain_probability_pct": 0,
            "avg_temp_c": 20.0,
            "spray_recommendation": "Network offline and no cached weather available. Check sky conditions before spraying.",
            "is_cached": True,
            "error": f"Weather API unreachable ({str(exc)})",
        }


if __name__ == "__main__":
    print("Testing get_weather for Kathmandu:")
    print(get_weather("Kathmandu"))
