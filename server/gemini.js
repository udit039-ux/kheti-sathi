import { GoogleGenAI, Type } from '@google/genai'

const MODEL_NAME = 'gemini-4-hydrogen'

export function getApiKey() {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || ''
  return key.trim()
}

export function hasGeminiKey() {
  return getApiKey().length > 0
}

function createClient() {
  const apiKey = getApiKey()
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.')
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  })
}

export async function generateChatReply({ prompt, systemInstruction, history = [] }) {
  const ai = createClient()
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

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents,
    config: {
      systemInstruction,
    },
  })

  const text = response.text?.trim()
  if (!text) {
    throw new Error('Model returned an empty response.')
  }
  return { text, provider: MODEL_NAME }
}

export async function generateDiagnosis({
  crop,
  symptoms,
  language = 'ne',
  imageBuffer = null,
  mimeType = 'image/jpeg',
}) {
  const ai = createClient()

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

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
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
  })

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
