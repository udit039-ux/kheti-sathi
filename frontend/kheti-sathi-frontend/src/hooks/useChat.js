import { useEffect, useRef, useState } from 'react'
import { addActivity } from '../lib/activity.js'
import { readStored, writeStored } from '../lib/storage.js'
import { sendChatMessage } from '../services/chatService.js'

const isHistory = (value) =>
  Array.isArray(value) &&
  value.every((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')

export function useChat(language) {
  const [messages, setMessages] = useState(() => readStored('chat', [], isHistory))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const controllerRef = useRef(null)

  useEffect(() => writeStored('chat', messages.slice(-50)), [messages])
  useEffect(() => () => controllerRef.current?.abort(), [])

  // `conversation` always ends with the user message that needs an answer.
  async function ask(conversation) {
    const controller = new AbortController()
    controllerRef.current = controller
    setLoading(true)
    setError(null)
    const history = conversation.slice(0, -1).slice(-10).map(({ role, content }) => ({ role, content }))
    try {
      const answer = await sendChatMessage(
        { message: conversation.at(-1).content, language, history },
        { signal: controller.signal },
      )
      if (controller.signal.aborted) return
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: answer.reply, sources: answer.sources, escalate: answer.escalate },
      ])
    } catch (caught) {
      if (!controller.signal.aborted) setError(caught)
    }
    if (!controller.signal.aborted) setLoading(false)
  }

  function send(content) {
    const next = [...messages, { role: 'user', content }]
    setMessages(next)
    addActivity('chat', content)
    ask(next)
  }

  function clear() {
    controllerRef.current?.abort()
    setMessages([])
    setLoading(false)
    setError(null)
  }

  const unanswered = !loading && messages.at(-1)?.role === 'user'
  return { messages, loading, error, unanswered, send, clear, retry: () => ask(messages) }
}
