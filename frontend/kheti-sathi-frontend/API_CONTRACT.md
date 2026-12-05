# Proposed API contract

This is a **proposal** for the FastAPI backend, not an agreed contract. Agree it with the backend
developer first. If it changes, only the files in `src/services/` need to change.

Base URL: `http://localhost:8000/api/v1`. All answers are JSON. Replace every `<...>` with real data.

## GET /health
```
{ "status": "ok", "image_diagnosis": false }
```
Set `image_diagnosis` to `true` only when the backend can really analyse photos.

## POST /chat
Request:
```
{ "message": "<question>", "language": "en" | "ne",
  "history": [ { "role": "user" | "assistant", "content": "<text>" } ] }
```
Response (`reply` required):
```
{ "reply": "<text>", "sources": ["<source>"], "escalate": false }
```

## POST /diagnosis
JSON request: `{ "crop": "tomato", "symptoms": "<text>", "language": "en" | "ne" }`

When `image_diagnosis` is true and a photo is chosen, the same fields arrive as
`multipart/form-data` with a file field named `image`.

Crop ids: tomato, potato, rice, maize, wheat, cauliflower, cabbage, chili, onion, cucumber, mustard.

Response (`matches` required, may be empty; `problem` required in each match):
```
{ "matches": [ { "problem": "<name>", "symptoms": "<text>", "safe_action": "<text>", "escalate": "yes" | "no" } ],
  "escalate": false, "source": "<source>", "image_analyzed": false }
```
The officer referral is shown if nothing matches, or any match does not clearly say "no".

## GET /weather?latitude=<number>&longitude=<number>
`current` needs at least one of its two numbers. `updated_at` is ISO 8601 with a time zone.
```
{ "current": { "temperature_c": <number>, "rain_probability_pct": <number> },
  "forecast": [ { "date": "YYYY-MM-DD", "temp_max_c": <number>, "temp_min_c": <number>, "rain_probability_pct": <number> } ],
  "updated_at": "<ISO time>", "is_stale": false,
  "spray":   { "suitable": true | false | null, "reason": "<text>" },
  "harvest": { "suitable": true | false | null, "reason": "<text>" },
  "source": "<source>" }
```
- The backend decides suitability. The frontend has no farming thresholds of its own.
- Data is treated as old if `is_stale` is true, `updated_at` is missing, or it is over 6 hours old.
  Old data never shows a suitability verdict.

## GET /market-prices
Search and market filtering happen in the browser.
```
{ "prices": [ { "crop": "potato", "market": "<name>", "date": "YYYY-MM-DD", "price_per_kg": <number> } ],
  "source": "<source>" }
```
Send the latest price per crop and market. Prices over 7 days old are labelled "Old price".

## Errors and CORS
Use normal HTTP status codes (404 or 501 shows "not available yet").
The backend must allow the frontend's origin, or the browser will block every request:
```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])
```
