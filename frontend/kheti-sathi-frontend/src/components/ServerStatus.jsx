import { useLanguage } from '../context/language.js'
import { useAsync } from '../hooks/useAsync.js'
import { getHealth } from '../services/healthService.js'

export default function ServerStatus() {
  const { t } = useLanguage()
  const { loading, error, retry } = useAsync((signal) => getHealth({ signal }), 'health')
  const state = loading ? 'checking' : error ? 'offline' : 'online'
  const dot = { checking: 'bg-gray-400', offline: 'bg-red-600', online: 'bg-leaf-600' }[state]
  return (
    <p role="status" className="flex items-center gap-2 text-sm">
      <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      {t(`server.${state}`)}
      {state === 'offline' && (
        <button type="button" onClick={retry} className="font-semibold text-leaf-700 underline">{t('common.retry')}</button>
      )}
    </p>
  )
}
