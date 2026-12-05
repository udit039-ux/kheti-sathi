import { Mic, RefreshCw, Send, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import ChatMessage from '../components/ChatMessage.jsx'
import { ErrorMessage, Loading, Notice } from '../components/StateViews.jsx'
import { useLanguage } from '../context/language.js'
import { useChat } from '../hooks/useChat.js'

export default function Assistant() {
  const { t, language } = useLanguage()
  const { messages, loading, error, unanswered, send, clear, retry } = useChat(language)
  const [draft, setDraft] = useState('')
  const [micNotice, setMicNotice] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    if (messages.length) endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [messages.length, loading])

  function submit(event) {
    event.preventDefault()
    const content = draft.trim()
    if (!content || loading) return
    send(content)
    setDraft('')
    setMicNotice(false)
  }

  function onKeyDown(event) {
    // isComposing: do not send while a Nepali keyboard is still building a word.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="page-title">{t('chat.title')}</h1>
        {messages.length > 0 && (
          <button type="button" onClick={clear} className="btn-light">
            <Trash2 aria-hidden className="h-4 w-4" />{t('chat.clear')}
          </button>
        )}
      </div>
      <Notice>{t('chat.safety')}</Notice>

      <div className="card min-h-64">
        {messages.length === 0 && <p className="py-16 text-center">{t('chat.empty')}</p>}
        <ol aria-live="polite" className="space-y-3">
          {messages.map((message, index) => <ChatMessage key={index} message={message} />)}
        </ol>
        {loading && <Loading label={t('chat.thinking')} />}
        {error && <div className="mt-3"><ErrorMessage error={error} onRetry={retry} /></div>}
        {unanswered && !error && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span>{t('chat.noReply')}</span>
            <button type="button" onClick={retry} className="btn-light">
              <RefreshCw aria-hidden className="h-4 w-4" />{t('common.retry')}
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {micNotice && <p role="status" className="text-sm font-semibold">{t('chat.micSoon')}</p>}
      <form onSubmit={submit} className="flex items-end gap-2">
        <button type="button" className="btn-light !min-h-12 !px-3" aria-label={t('chat.mic')} title={t('chat.mic')} onClick={() => setMicNotice(true)}>
          <Mic aria-hidden />
        </button>
        <textarea
          className="field resize-none"
          rows={2}
          maxLength={2000}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t('chat.placeholder')}
          aria-label={t('chat.placeholder')}
        />
        <button type="submit" className="btn !px-3" disabled={loading || !draft.trim()} aria-label={t('chat.send')}>
          <Send aria-hidden />
        </button>
      </form>
    </div>
  )
}
