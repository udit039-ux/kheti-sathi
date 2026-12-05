import { useLanguage } from '../context/language.js'
import OfficerReferral from './OfficerReferral.jsx'
import { marked } from 'marked'

// Configure marked options for clean chat rendering
marked.setOptions({
  breaks: true,
  gfm: true,
})

export default function ChatMessage({ message }) {
  const { t } = useLanguage()
  const mine = message.role === 'user'
  const htmlContent = !mine && message.content ? marked.parse(message.content) : null

  return (
    <li className={`flex flex-col gap-2 ${mine ? 'items-end' : 'items-start'}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${mine ? 'bg-leaf-600 text-white' : 'border border-leaf-100 bg-white text-slate-800 shadow-sm'}`}>
        <p className="text-xs font-bold opacity-80 mb-1">{t(mine ? 'chat.you' : 'chat.bot')}</p>
        {mine ? (
          <p className="break-words whitespace-pre-wrap">{message.content}</p>
        ) : (
          <div
            className="chat-prose break-words text-sm leading-relaxed"
            dangerouslySetInnerHTML={{ __html: htmlContent }}
          />
        )}
        {message.sources?.length > 0 && (
          <p className="mt-2 text-xs opacity-75 border-t border-leaf-100/50 pt-1.5">{t('common.source')}: {message.sources.join(', ')}</p>
        )}
      </div>
      {message.escalate && <OfficerReferral />}
    </li>
  )
}
