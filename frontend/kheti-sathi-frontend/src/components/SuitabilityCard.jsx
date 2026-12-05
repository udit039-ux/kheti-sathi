import { CheckCircle2, CircleHelp, XCircle } from 'lucide-react'
import { useLanguage } from '../context/language.js'

export default function SuitabilityCard({ title, assessment, isStale }) {
  const { t } = useLanguage()
  // Old data never gets a "suitable" verdict.
  const suitable = isStale ? null : assessment.suitable
  const [Icon, label, tone] =
    suitable === true ? [CheckCircle2, 'weather.suitable', 'text-leaf-700']
    : suitable === false ? [XCircle, 'weather.unsuitable', 'text-red-700']
    : [CircleHelp, 'weather.notAssessed', 'text-gray-600']
  return (
    <div className="card">
      <h2 className="font-bold">{title}</h2>
      <p className={`mt-2 flex items-center gap-2 text-lg font-semibold ${tone}`}>
        <Icon aria-hidden className="h-6 w-6 shrink-0" />{t(label)}
      </p>
      {!isStale && assessment.reason && <p className="mt-1 text-sm">{assessment.reason}</p>}
    </div>
  )
}
