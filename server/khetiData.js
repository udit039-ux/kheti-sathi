import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = path.resolve(__dirname, '..', 'data')
export const GUIDE_PATH = path.join(DATA_DIR, 'crop_guide.csv')

export const CROP_ALIASES = {
  tamatar: 'tomato',
  golbheda: 'tomato',
  golbhenda: 'tomato',
  'गोलभेंडा': 'tomato',
  'गोलभेँडा': 'tomato',
  'टमाटर': 'tomato',
  aalu: 'potato',
  alu: 'potato',
  'आलु': 'potato',
  pyaj: 'onion',
  pyaz: 'onion',
  'प्याज': 'onion',
  banda: 'cabbage',
  bandagobi: 'cabbage',
  'बन्दा': 'cabbage',
  kauli: 'cauliflower',
  cauli: 'cauliflower',
  cauliflower: 'cauliflower',
  'काउली': 'cauliflower',
  brocauli: 'broccoli',
  broccoli: 'broccoli',
  'ब्रोकाउली': 'broccoli',
  aduwa: 'ginger',
  'अदुवा': 'ginger',
  lasun: 'garlic',
  'लसुन': 'garlic',
  bhindi: 'okra',
  okra: 'okra',
  'भिन्डी': 'okra',
  karela: 'bitter_gourd',
  'करेला': 'bitter_gourd',
  lauka: 'bottle_gourd',
  'लौका': 'bottle_gourd',
  ghiraula: 'sponge_gourd',
  'घिरौला': 'sponge_gourd',
  parwal: 'pointed_gourd',
  'परवर': 'pointed_gourd',
  farsi: 'pumpkin',
  'फर्सी': 'pumpkin',
  mula: 'radish',
  radish: 'radish',
  'मुला': 'radish',
  gajar: 'carrot',
  'गाजर': 'carrot',
  bhenta: 'brinjal',
  bhanta: 'brinjal',
  eggplant: 'brinjal',
  'भन्टा': 'brinjal',
  saag: 'spinach_leaf',
  'पालुङ्गो': 'spinach_leaf',
  'रायो': 'brd_leaf_mustard',
  rayo: 'brd_leaf_mustard',
  tama: 'bamboo_shoot',
  'तामा': 'bamboo_shoot',
  gundruk: 'gundruk',
  'गुन्द्रुक': 'gundruk',
  chilli: 'chili',
  chili: 'chili',
  khursani: 'chili',
  'खुर्सानी': 'chili',
  kankro: 'cucumber',
  'काँक्रो': 'cucumber',
  makai: 'maize',
  'मक्कै': 'maize',
  'मकै': 'maize',
  simi: 'bean',
  'सिमी': 'bean',
  kerau: 'peas',
  'केराउ': 'peas',
  bodi: 'cow_pea',
  'बोडी': 'cow_pea',
  dhan: 'rice',
  'धान': 'rice',
  gahun: 'wheat',
  'गहुँ': 'wheat',
  tori: 'mustard',
  'तोरी': 'mustard',
  suntala: 'citrus',
  'सुन्तला': 'citrus',
}

export function normalizeCropName(name) {
  const cleaned = String(name || '').trim().toLowerCase()
  return CROP_ALIASES[cleaned] ?? cleaned
}

function parseCsvLine(line) {
  const fields = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        current += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      fields.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  fields.push(current)
  return fields
}

export function readCropGuide() {
  if (!fs.existsSync(GUIDE_PATH)) return []
  const raw = fs.readFileSync(GUIDE_PATH, 'utf-8')
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0)
  if (lines.length < 2) return []
  const headers = parseCsvLine(lines[0]).map((h) => h.trim())
  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line)
    const row = {}
    headers.forEach((header, idx) => {
      row[header] = (values[idx] ?? '').trim()
    })
    return row
  })
}

export function lookupCropProblem(crop, symptom = '') {
  const targetCrop = normalizeCropName(crop)
  const rows = readCropGuide()
  if (rows.length === 0) {
    return [{ error: `Crop guide database not found at ${GUIDE_PATH}` }]
  }

  const cropRows = rows.filter((r) => normalizeCropName(r.crop) === targetCrop)
  if (cropRows.length === 0) {
    return [{
      status: 'not_found',
      message: `No entry found for crop '${crop}'. Please escalate to the local agriculture office (कृषि शाखा / ज्ञान केन्द्र).`,
      escalate: 'yes',
    }]
  }

  const query = String(symptom || '').trim().toLowerCase()
  if (!query) return cropRows

  const tokens = query.split(/\s+/).filter(Boolean)
  const matches = cropRows.filter((row) => {
    const haystack = `${row.symptoms || ''} ${row.problem || ''}`.toLowerCase()
    return tokens.some((term) => haystack.includes(term))
  })

  if (matches.length === 0) {
    return [{
      status: 'no_symptom_match',
      message: `Symptoms '${symptom}' for '${crop}' did not match registered diseases. Consult the local agriculture office.`,
      available_known_problems: cropRows.map((r) => r.problem),
      escalate: 'yes',
    }]
  }

  return matches
}

export function getAllMarketPrices() {
  const candidates = [
    path.join(DATA_DIR, 'kalimati_tarkari_dataset_merged_cleaned.csv'),
    path.join(DATA_DIR, 'prices.csv'),
  ]
  const csvPath = candidates.find((p) => fs.existsSync(p))
  if (!csvPath) return []

  const raw = fs.readFileSync(csvPath, 'utf-8')
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0)
  if (lines.length < 2) return []

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase())
  const nameIdx = headers.indexOf('name')
  const dateIdx = headers.indexOf('date')
  const avgIdx = headers.indexOf('average')
  if (nameIdx === -1 || dateIdx === -1 || avgIdx === -1) return []

  const latestByCrop = new Map()
  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i])
    const rawName = (cols[nameIdx] || '').trim()
    const date = (cols[dateIdx] || '').trim()
    const avg = Number.parseFloat(cols[avgIdx])
    if (!rawName || !date || !Number.isFinite(avg) || avg <= 0) continue

    const prev = latestByCrop.get(rawName)
    if (!prev || date > prev.date) {
      latestByCrop.set(rawName, {
        crop: rawName.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        market: 'Kalimati, Kathmandu',
        date,
        price_per_kg: Math.round(avg * 100) / 100,
      })
    }
  }

  return Array.from(latestByCrop.values()).sort((a, b) => a.crop.localeCompare(b.crop))
}

export function getMarketPrice(crop) {
  const target = normalizeCropName(crop)
  const prices = getAllMarketPrices()
  const match = prices.find((p) => normalizeCropName(p.crop) === target || p.crop.toLowerCase().includes(target))
  if (!match) return null
  return {
    crop: target,
    market: match.market,
    date: match.date,
    average_price_per_kg: match.price_per_kg,
    currency: 'NPR',
  }
}

