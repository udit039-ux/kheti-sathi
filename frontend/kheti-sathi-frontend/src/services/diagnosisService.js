import { request } from './api.js'
import { ensure, flag, isObject, text } from './validate.js'

export function parseDiagnosis(data) {
  ensure(isObject(data) && Array.isArray(data.matches))
  const matches = data.matches.map((item) => {
    ensure(isObject(item) && text(item.problem))
    return {
      problem: text(item.problem),
      symptoms: text(item.symptoms),
      safeAction: text(item.safe_action),
      escalate: flag(item.escalate),
    }
  })
  return {
    matches,
    // Refer to an officer when asked to, when nothing matched, or when any match needs it.
    escalate:
      flag(data.escalate) === true || matches.length === 0 || matches.some((m) => m.escalate !== false),
    source: text(data.source),
    imageAnalyzed: data.image_analyzed === true,
  }
}

export async function requestDiagnosis({ crop, symptoms, language, image }, { signal } = {}) {
  let body = { crop, symptoms, language }
  if (image) {
    const form = new FormData()
    Object.entries(body).forEach(([key, value]) => form.append(key, value))
    form.append('image', image)
    body = form
  }
  const data = await request('/diagnosis', { method: 'POST', body, signal, timeout: 90000 })
  return parseDiagnosis(data)
}
