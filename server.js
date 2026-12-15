import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import {
  formatGeminiError,
  generateChatReply,
  generateDiagnosis,
  getApiKeys,
  getOllamaConfig,
  hasGeminiKey,
} from './server/gemini.js'
import { getAllMarketPrices, getMarketPrice, lookupCropProblem, readCropGuide } from './server/khetiData.js'
import { applySafetyGate, scanForUnauthorizedChemicals } from './server/safetyGate.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT) || 3000
const HOST = '0.0.0.0'
const DIST_DIR = path.join(__dirname, 'frontend', 'kheti-sathi-frontend', 'dist')

const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
})

const weatherCache = new Map()

// 1. Health Endpoint
app.get('/api/v1/health', (req, res) => {
  const { model: ollamaModel } = getOllamaConfig()
  res.json({
    status: 'ok',
    image_diagnosis: hasGeminiKey(),
    models_available: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
    configured_keys: getApiKeys().length,
    ollama_model: ollamaModel,
  })
})

// 2. Market Prices Endpoint
app.get('/api/v1/market-prices', (req, res) => {
  res.json({
    prices: getAllMarketPrices(),
    source: 'Kalimati Fruits & Vegetable Market Development Board (KFVMDB)',
  })
})

// 3. Weather Endpoint (Open-Meteo + in-memory cache fallback)
app.get('/api/v1/weather', async (req, res) => {
  const lat = Number.parseFloat(req.query.latitude ?? '27.7172')
  const lon = Number.parseFloat(req.query.longitude ?? '85.3240')
  const latitude = Number.isFinite(lat) ? lat : 27.7172
  const longitude = Number.isFinite(lon) ? lon : 85.324

  const cacheKey = `${latitude.toFixed(3)}_${longitude.toFixed(3)}`
  const nowIso = new Date().toISOString()

  try {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,precipitation_probability',
      hourly: 'temperature_2m,precipitation_probability',
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto',
      forecast_days: '7',
    })
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      signal: AbortSignal.timeout(7000),
    })
    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`)
    }
    const data = await response.json()

    const currTemp = data?.current?.temperature_2m
    const currRainProb = data?.current?.precipitation_probability ?? 0
    const daily = data?.daily ?? {}
    const dates = Array.isArray(daily.time) ? daily.time : []
    const maxTemps = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max : []
    const minTemps = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min : []
    const rainProbs = Array.isArray(daily.precipitation_probability_max) ? daily.precipitation_probability_max : []

    const forecast = dates.map((date, idx) => ({
      date,
      temp_max_c: maxTemps[idx] != null ? Math.round(Number(maxTemps[idx]) * 10) / 10 : null,
      temp_min_c: minTemps[idx] != null ? Math.round(Number(minTemps[idx]) * 10) / 10 : null,
      rain_probability_pct: rainProbs[idx] != null ? Math.round(Number(rainProbs[idx])) : 0,
    }))

    const maxRainToday = rainProbs.length > 0 ? Number(rainProbs[0]) : Number(currRainProb)

    let spraySuit = true
    let sprayReason = 'Favorable dry weather with low rain probability. Safe window for spraying.'
    if (maxRainToday > 40) {
      spraySuit = false
      sprayReason = 'High rain probability (>40%). Foliar chemicals or organic sprays will be washed away.'
    } else if (maxRainToday > 20) {
      spraySuit = false
      sprayReason = 'Moderate rain probability. Spraying is risky; only spray in early morning if urgent.'
    }

    let harvestSuit = true
    let harvestReason = 'Clear, dry conditions. Safe for harvesting and sun-drying produce.'
    if (maxRainToday > 35) {
      harvestSuit = false
      harvestReason = 'Rain expected today. Wet harvesting may cause fungal rot in storage.'
    }

    const payload = {
      current: {
        temperature_c: currTemp != null ? Math.round(Number(currTemp) * 10) / 10 : 20.0,
        rain_probability_pct: Math.round(Number(currRainProb) || 0),
      },
      forecast,
      updated_at: nowIso,
      is_stale: false,
      spray: { suitable: spraySuit, reason: sprayReason },
      harvest: { suitable: harvestSuit, reason: harvestReason },
      source: 'Open-Meteo Global Meteorological Forecast',
    }

    weatherCache.set(cacheKey, payload)
    res.json(payload)
  } catch {
    const cached = weatherCache.get(cacheKey)
    if (cached) {
      return res.json({
        ...cached,
        is_stale: true,
      })
    }

    res.json({
      current: { temperature_c: 20.0, rain_probability_pct: 10 },
      forecast: [
        {
          date: nowIso.slice(0, 10),
          temp_max_c: 24.0,
          temp_min_c: 12.0,
          rain_probability_pct: 10,
        },
      ],
      updated_at: nowIso,
      is_stale: true,
      spray: { suitable: null, reason: 'Weather data currently offline.' },
      harvest: { suitable: null, reason: 'Weather data currently offline.' },
      source: 'Offline Estimated Baseline',
    })
  }
})

// 4. Diagnosis Endpoint (CSV Pathology Guide + Gemini Vision/Text)
app.post('/api/v1/diagnosis', upload.single('image'), async (req, res) => {
  try {
    const cropName = String(req.body?.crop || '').trim().toLowerCase()
    const symptomsText = String(req.body?.symptoms || '').trim()
    const lang = String(req.body?.language || 'ne').trim()
    const imageFile = req.file || null
    const imageAnalyzed = Boolean(imageFile)

    const rawMatches = lookupCropProblem(cropName, symptomsText)
    const matches = []
    let hasEscalate = false

    for (const item of rawMatches) {
      if (item.problem) {
        const esc = String(item.escalate || 'no').trim().toLowerCase()
        if (esc === 'yes') hasEscalate = true
        matches.push({
          problem: item.problem,
          symptoms: item.symptoms || '',
          safe_action: item.safe_action || '',
          escalate: esc,
        })
      } else if (item.status === 'not_found' || item.status === 'no_symptom_match') {
        hasEscalate = true
      }
    }

    if (matches.length === 0 || imageFile) {
      if (hasGeminiKey()) {
        try {
          const aiDiag = await generateDiagnosis({
            crop: cropName,
            symptoms: symptomsText,
            language: lang,
            imageBuffer: imageFile?.buffer ?? null,
            mimeType: imageFile?.mimetype || 'image/jpeg',
          })

          const { isSafe } = scanForUnauthorizedChemicals(`${aiDiag.problem} ${aiDiag.safe_action}`)
          if (!isSafe) {
            aiDiag.safe_action = applySafetyGate(aiDiag.safe_action, lang)
            aiDiag.escalate = 'yes'
          }
          if (aiDiag.escalate === 'yes') hasEscalate = true
          matches.push(aiDiag)
        } catch (err) {
          if (imageFile && matches.length === 0) {
            const formatted = formatGeminiError(err)
            return res.status(formatted.status).json({ error: formatted.message })
          }
        }
      } else if (imageFile) {
        return res.status(503).json({ error: 'Image diagnosis requires GEMINI_API_KEY to be configured.' })
      }
    }

    if (matches.length === 0) {
      matches.push({
        problem: `Unregistered Condition in ${cropName ? cropName.charAt(0).toUpperCase() + cropName.slice(1) : 'Crop'}`,
        symptoms: symptomsText || 'General foliage distress',
        safe_action:
          'Isolate affected plants, avoid excessive moisture, and bring a leaf sample to your local municipality agriculture office.',
        escalate: 'yes',
      })
      hasEscalate = true
    }

    res.json({
      matches,
      escalate: hasEscalate,
      source: 'Nepal Department of Agriculture / NARC Crop Pathology Guide',
      image_analyzed: imageAnalyzed && matches.length > 0,
    })
  } catch (err) {
    res.status(500).json({ error: err.message || 'Diagnosis failed.' })
  }
})

// 5. Chat Endpoint
app.post('/api/v1/chat', async (req, res) => {
  try {
    const userMsg = String(req.body?.message || '').trim()
    const lang = String(req.body?.language || 'ne').trim()
    const history = Array.isArray(req.body?.history) ? req.body.history : []

    if (!userMsg) {
      return res.status(400).json({ error: 'Message is required.' })
    }

    const { isSafe } = scanForUnauthorizedChemicals(userMsg)
    if (!isSafe) {
      return res.json({
        reply: applySafetyGate(userMsg, lang),
        sources: ['Nepal Pesticide Management Centre (PQPMC) Banned Directory'],
        escalate: true,
      })
    }

    const sources = []
    const contextNotes = []
    const msgLower = userMsg.toLowerCase()

    if (['price', 'rate', 'cost', 'भाउ', 'दर', 'कति'].some((w) => msgLower.includes(w) || userMsg.includes(w))) {
      for (const crop of ['tomato', 'potato', 'onion', 'ginger', 'cabbage', 'cauliflower', 'apple', 'garlic']) {
        if (msgLower.includes(crop) || userMsg.includes(crop)) {
          const pData = getMarketPrice(crop)
          if (pData) {
            contextNotes.push(`Market Price Data for ${crop}: ${JSON.stringify(pData)}`)
            sources.push('Kalimati Wholesale Market Database')
          }
          break
        }
      }
    }

    if (['weather', 'rain', 'spray', 'हावापानी', 'मौसम', 'पानी', 'छर्ने'].some((w) => msgLower.includes(w) || userMsg.includes(w))) {
      sources.push('Open-Meteo Meteorological Service')
    }

    if (['disease', 'pest', 'spots', 'yellow', 'रोग', 'कीरा', 'डढुवा', 'पात', 'blight', 'rot'].some((w) => msgLower.includes(w) || userMsg.includes(w))) {
      sources.push('Nepal DoA / NARC Crop Pathology Database')
      const guideRows = readCropGuide()
      const matchedRows = guideRows.filter((row) => msgLower.includes((row.crop || '').toLowerCase())).slice(0, 3)
      if (matchedRows.length > 0) {
        contextNotes.push(`Relevant Nepal DoA Pathology Records: ${JSON.stringify(matchedRows)}`)
      }
    }

    const systemInstruction =
      'You are Kheti Sathi (खेती साथी), an expert autonomous AI farming assistant for Nepali farmers.\n' +
      'COMMUNICATION RULES:\n' +
      `- Farmer language preference: ${lang === 'ne' ? 'Nepali (Devanagari/Romanized)' : 'English'}.\n` +
      '- If the farmer asks in Nepali, reply in respectful, easy-to-understand Nepali.\n' +
      '- If the farmer asks in English, reply in English.\n' +
      '- Ground all advice in Nepal Department of Agriculture (DoA / NARC) practices.\n' +
      '- CONVERSATIONAL CONTINUITY: You remember the full prior chat history. If the farmer provides their location, crop, or farming setup in response to your previous question, immediately use that context to give them the specific advice they asked for without re-introducing yourself or restarting the greeting.\n' +
      '- Always emphasize organic remedies (Trichoderma, neem, farmyard manure, crop rotation).\n' +
      '- Format responses using Markdown (### Headings, * Bullet items, **bold highlights**, --- dividers).\n' +
      '- Keep answers practical, clear, and concise (around 150-250 words unless step-by-step instructions are essential) so farmers receive fast replies.\n' +
      '- NEVER invent synthetic chemical doses or unapproved pesticides.\n' +
      '- If a disease is severe or unknown, advise consulting the local municipality agriculture officer (गाउँपालिका कृषि शाखा / कृषि ज्ञान केन्द्र).'

    const prompt = contextNotes.length > 0 ? `${userMsg}\n\n[Context Data:\n${contextNotes.join('\n')}]` : userMsg

    const { text: aiReply, provider } = await generateChatReply({
      prompt,
      systemInstruction,
      history,
    })

    let escalate = false
    const safeReply = applySafetyGate(aiReply, lang)
    if (safeReply !== aiReply) {
      escalate = true
    }

    sources.push(provider)

    res.json({
      reply: safeReply,
      sources: [...new Set(sources)],
      escalate,
    })
  } catch (err) {
    const formatted = formatGeminiError(err)
    res.status(formatted.status).json({ error: formatted.message })
  }
})

// 6. Serve built React SPA
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR))
}

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ detail: 'Not found' })
  }
  if (req.method === 'GET' && fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    return res.sendFile(path.join(DIST_DIR, 'index.html'))
  }
  next()
})

app.listen(PORT, HOST, () => {
  console.log(`Kheti Sathi server running at http://${HOST}:${PORT}`)
})
