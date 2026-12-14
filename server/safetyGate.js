import { readCropGuide } from './khetiData.js'

// Known banned or hazardous pesticides in Nepal
export const PROHIBITED_OR_HIGH_HAZARD = new Set([
  'chlorpyrifos',
  'paraquat',
  'monocrotophos',
  'ddt',
  'phorate',
  'carbofuran',
  'endosulfan',
  'methyl parathion',
  'phosphamidon',
  'aldrin',
  'dieldrin',
  'chlordane',
  'heptachlor',
  'lindane',
  'cypermethrin',
  'glyphosate',
])

// Safe general agricultural terms that should never be flagged as specific chemical compounds
export const SAFE_COMMON_TERMS = new Set([
  'pesticide',
  'pesticides',
  'fungicide',
  'fungicides',
  'herbicide',
  'herbicides',
  'insecticide',
  'insecticides',
  'biopesticide',
  'biopesticides',
  'acaricide',
  'nematicide',
  'rodenticide',
  'bactericide',
  'fertilizer',
  'fertilizers',
  'micronutrient',
  'micronutrients',
])

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function getApprovedRemedies() {
  const rows = readCropGuide()
  const approved = new Set()
  for (const row of rows) {
    const chems = row.allowed_chemicals || ''
    for (const item of chems.split(';')) {
      const cleaned = item.trim().toLowerCase()
      if (cleaned && cleaned !== 'none (cultural/organic only)') {
        approved.add(cleaned)
        for (const sub of cleaned.split(/\s+/)) {
          if (sub.length > 4) approved.add(sub)
        }
      }
    }
  }
  return approved
}

export function scanForUnauthorizedChemicals(text) {
  const textLower = String(text || '').toLowerCase()
  const violations = []

  for (const chemical of PROHIBITED_OR_HIGH_HAZARD) {
    const regex = new RegExp(`\\b${escapeRegex(chemical)}\\b`, 'i')
    if (regex.test(textLower)) {
      violations.push(`Prohibited/Hazardous substance: '${chemical}'`)
    }
  }

  const approved = getApprovedRemedies()
  const suffixRegex = /\b[a-zA-Z]{5,}(?:cide|thrin|phosphate|mectin|zole|conazole)\b/g
  const potentialChems = new Set(textLower.match(suffixRegex) || [])
  for (const pot of potentialChems) {
    if (SAFE_COMMON_TERMS.has(pot)) continue
    const isApproved = Array.from(approved).some((app) => app.includes(pot))
    if (!isApproved) {
      violations.push(`Unregistered chemical ingredient: '${pot}'`)
    }
  }

  return { isSafe: violations.length === 0, violations }
}

export function applySafetyGate(responseText, language = 'ne') {
  const { isSafe, violations } = scanForUnauthorizedChemicals(responseText)
  if (isSafe) return responseText

  if (language === 'en') {
    return (
      `⚠️ **Safety Gate Intervention**: The generated advice mentioned unauthorized or hazardous chemicals ` +
      `(${violations.join(', ')}). ` +
      'Under Nepal Department of Agriculture guidelines, unverified chemical recommendations are restricted. ' +
      'Please visit your nearest local Agriculture Knowledge Center (कृषि ज्ञान केन्द्र) or Rural Municipality Agriculture Branch for safe, approved treatment.'
    )
  }

  return (
    '⚠️ **सुरक्षा नियन्त्रण (Safety Gate)**: यो सल्लाहमा नेपाल सरकारद्वारा अनधिकृत वा जोखिमपूर्ण रासायनिक विषादीको उल्लेख पाइएको छ। ' +
    'विषादीको जथाभावी प्रयोगले बाली, माटो र स्वास्थ्यमा गम्भीर असर पुर्‍याउन सक्छ। ' +
    'कृपया सुरक्षित रोकथाम तथा प्राविधिक सल्लाहका लागि नजिकैको स्थानीय **कृषि ज्ञान केन्द्र** वा **पालिकाको कृषि शाखा**मा सम्पर्क गर्नुहोस्।'
  )
}
