import { request } from './api.js'
import { ensure, isObject, text } from './validate.js'

export function parseChat(data) {
  ensure(isObject(data) && text(data.reply))
  return {
    reply: text(data.reply),
    sources: Array.isArray(data.sources) ? data.sources.map(text).filter(Boolean) : [],
    escalate: data.escalate === true,
  }
}

export async function sendChatMessage({ message, language, history }, { signal } = {}) {
  const data = await request('/chat', {
    method: 'POST',
    body: { message, language, history },
    signal,
    timeout: 90000, // local models can be slow
  })
  return parseChat(data)
}
