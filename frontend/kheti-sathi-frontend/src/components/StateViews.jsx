import { AlertTriangle, Info, LoaderCircle, RefreshCw } from 'lucide-react'
import { useLanguage } from '../context/language.js'

export function Loading({ label }) {
  const { t } = useLanguage()
  return (
    <p role="status" className="flex items-center gap-2 py-3">
      <LoaderCircle aria-hidden className="h-5 w-5 shrink-0 animate-spin text-leaf-600" />
      {label ?? t('common.loading')}
    </p>
  )
}

export function ErrorMessage({ error, title, onRetry }) {
  const { t } = useLanguage()
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900">
      <p className="flex items-start gap-2 font-semibold">
        <AlertTriangle aria-hidden className="mt-1 h-5 w-5 shrink-0" />
        <span>{title && `${title} `}{t(`error.${error?.kind ?? 'server'}`)}</span>
      </p>
      {error?.detail && <p className="mt-1 pl-7 text-sm text-red-800">{error.detail}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-light mt-3">
          <RefreshCw aria-hidden className="h-4 w-4" />{t('common.retry')}
        </button>
      )}
    </div>
  )
}

export function Notice({ children, tone = 'info' }) {
  const warning = tone === 'warning'
  const Icon = warning ? AlertTriangle : Info
  return (
    <div className={`flex items-start gap-2 rounded-2xl border p-4 ${warning ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-leaf-200 bg-leaf-50'}`}>
      <Icon aria-hidden className="mt-1 h-5 w-5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}
