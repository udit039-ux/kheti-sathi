import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai'

const PRIMARY_MODEL = 'gemini-4-hydrogen'
const FALLBACK_MODEL = 'gemini-3.5-flash-lite'
const CANDIDATE_MODELS = [PRIMARY_MODEL, FALLBACK_MODEL]
const MODEL_TIMEOUT_MS = 18000

function isPlaceholderKey(value) {
  const v = String(value || '').trim()
  if (!v) return true
  const lower = v.toLowerCase()
  return (
    lower.startsWith('your_') ||
    lower.includes('your_api_key') ||
    lower.includes('placeholder') ||
    lower.startsWith('<') ||
    v.length < 15
  )
}

export function getApiKeys() {
  const rawKeys = [process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY]
  const valid = []
  for (const raw of rawKeys) {
    const trimmed = String(raw || '').trim()
    if (!isPlaceholderKey(trimmed) && !valid.includes(trimmed)) {
      valid.push(trimmed)
    }
  }
  return valid
}

export function hasGeminiKey() {
  return getApiKeys().length > 0
}

export function getOllamaConfig() {
  const baseUrl = String(process.env.OLLAMA_API_BASE || 'http://localhost:11434').replace(/\/+$/, '')
  const model = String(process.env.OLLAMA_MODEL || 'qwen2.5:7b').replace('ollama_chat/', '').trim()
  return { baseUrl, model }
}

export function formatGeminiError(err) {
  const raw = String(err?.message || err || 'Upstream AI service error.')
  console.error('[Gemini Error]', raw)
  if (raw.includes('not configured')) {
    return {
      status: 503,
      message: 'AI service is not configured. Please check GEMINI_API_KEY in Settings > Secrets.',
    }
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 502,
      message: 'The configured Gemini API key is invalid or unauthorized. Please check GEMINI_API_KEY in Settings > Secrets.',
    }
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI service quota or rate limit reached. Please try again in a moment.',
    }
  }
  if (err?.name === 'AbortError' || err?.name === 'TimeoutError' || raw.includes('aborted') || raw.includes('timed out')) {
    return {
      status: 504,
      message: 'The AI service took too long to respond. Please try again.',
    }
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message: 'The AI model is temporarily busy due to high demand. Please try again in a few seconds.',
    }
  }
  return {
    status: 500,
    message: 'AI service encountered an unexpected error. Please try again.',
  }
}

function createClient(apiKey) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  })
}

function withModelDefaults(params, model) {
  const config = {
    ...(params.config || {}),
    abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
  }
  if (model === PRIMARY_MODEL && !config.thinkingConfig) {
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW }
  }
  return { ...params, model, config }
}

function isKeyOrQuotaError(err) {
  const msg = String(err?.message || err || '')
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid') ||
    msg.includes('PERMISSION_DENIED')
  )
}

async function generateWithRetry(buildParams) {
  const apiKeys = getApiKeys()
  if (apiKeys.length === 0) {
    throw new Error('GEMINI_API_KEY is not configured on the server.')
  }

  let lastError = null
  for (const model of CANDIDATE_MODELS) {
    for (let keyIdx = 0; keyIdx < apiKeys.length; keyIdx += 1) {
      const ai = createClient(apiKeys[keyIdx])
      try {
        const params = withModelDefaults(buildParams(model), model)
        const response = await ai.models.generateContent(params)
        return { response, model, keyIndex: keyIdx + 1 }
      } catch (err) {
        lastError = err
        console.warn(`[Gemini] ${model} (Key #${keyIdx + 1}) failed:`, err?.message || err)
        if (!isKeyOrQuotaError(err)) {
          break
        }
      }
    }
  }
  throw lastError
}

async function tryOllamaFallback({ prompt, systemInstruction, history = [] }) {
  if (!String(process.env.OLLAMA_API_BASE || '').trim()) {
    throw new Error('Ollama is not configured.')
  }
  const { baseUrl, model } = getOllamaConfig()
  const messages = [{ role: 'system', content: systemInstruction }]
  for (const turn of history) {
    const content = typeof turn?.content === 'string' ? turn.content.trim() : ''
    if (!content) continue
    const role = turn.role === 'assistant' || turn.role === 'model' || turn.role === 'bot' ? 'assistant' : 'user'
    messages.push({ role, content })
  }
  messages.push({ role: 'user', content: prompt })

  const resp = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: false }),
    signal: AbortSignal.timeout(3000),
  })
  if (!resp.ok) {
    throw new Error(`Ollama HTTP ${resp.status}`)
  }
  const data = await resp.json()
  const text = data?.message?.content?.trim()
  if (!text) {
    throw new Error('Ollama returned an empty response.')
  }
  return { text, provider: `Ollama Local (${model})` }
}

export async function generateChatReply({ prompt, systemInstruction, history = [] }) {
  const contents = []

  for (const turn of history) {
    const content = typeof turn?.content === 'string' ? turn.content.trim() : ''
    if (!content) continue
    const role = turn.role === 'assistant' || turn.role === 'model' || turn.role === 'bot' ? 'model' : 'user'
    contents.push({
      role,
      parts: [{ text: content }],
    })
  }

  contents.push({
    role: 'user',
    parts: [{ text: prompt }],
  })

  try {
    const { response, model, keyIndex } = await generateWithRetry((m) => ({
      model: m,
      contents,
      config: {
        systemInstruction,
      },
    }))

    const text = response.text?.trim()
    if (!text) {
      throw new Error('Model returned an empty response.')
    }
    return { text, provider: `${model} (Key #${keyIndex})` }
  } catch (geminiErr) {
    try {
      return await tryOllamaFallback({ prompt, systemInstruction, history })
    } catch {
      throw geminiErr
    }
  }
}

export async function generateDiagnosis({
  crop,
  symptoms,
  language = 'ne',
  imageBuffer = null,
  mimeType = 'image/jpeg',
}) {
  const systemInstruction =
    'You are an expert plant pathologist assisting Nepali farmers. ' +
    `Respond in ${language === 'en' ? 'English' : 'Nepali (with English/scientific disease name in parentheses if helpful)'}. ` +
    'Diagnose the plant issue based on the description and any attached crop photo. ' +
    'Ground treatment strictly in Nepal Department of Agriculture (NARC) best practices, prioritizing organic and cultural remedies (Trichoderma, neem oil, Bordeaux mixture, sanitation). ' +
    'NEVER prescribe banned or unapproved hazardous chemicals or invent synthetic chemical dosages. ' +
    'Set escalate to "yes" for severe blights, viral diseases, bacterial wilt, or uncertain cases.'

  const parts = []
  if (imageBuffer) {
    parts.push({
      inlineData: {
        mimeType,
        data: imageBuffer.toString('base64'),
      },
    })
  }
  parts.push({
    text: `Crop: ${crop}\nSymptoms: ${symptoms}\nPlease diagnose this crop problem.`,
  })

  const { response } = await generateWithRetry((m) => ({
    model: m,
    contents: { parts },
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          problem: {
            type: Type.STRING,
            description: 'Disease or pest name with Nepali transliteration',
          },
          symptoms: {
            type: Type.STRING,
            description: 'Key observed symptoms',
          },
          safe_action: {
            type: Type.STRING,
            description: 'Cultural, biological, and DoA safe remedies',
          },
          escalate: {
            type: Type.STRING,
            description: 'Either yes or no',
          },
        },
        required: ['problem', 'symptoms', 'safe_action', 'escalate'],
      },
    },
  }))

  const jsonText = (response.text ?? '{}').trim()
  const parsed = JSON.parse(jsonText)
  if (!parsed?.problem) {
    throw new Error('Invalid diagnosis payload returned by model.')
  }

  return {
    problem: String(parsed.problem),
    symptoms: String(parsed.symptoms || symptoms),
    safe_action: String(parsed.safe_action || 'Consult local agriculture technician.'),
    escalate: String(parsed.escalate || 'yes').toLowerCase() === 'no' ? 'no' : 'yes',
  }
}
