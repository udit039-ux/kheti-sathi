import { useLanguage } from '../context/language.js'
import OfficerReferral from './OfficerReferral.jsx'
import { Notice } from './StateViews.jsx'

export default function DiagnosisResult({ result, sentImage }) {
  const { t } = useLanguage()
  return (
    <section aria-live="polite" className="space-y-3">
      <h2 className="text-xl font-bold">{t('diagnosis.result')}</h2>
      {sentImage && !result.imageAnalyzed && <Notice>{t('diagnosis.imageNotAnalyzed')}</Notice>}
      {result.matches.length === 0 && <Notice>{t('diagnosis.none')}</Notice>}
      {result.matches.map((match, index) => (
        <article key={`${match.problem}-${index}`} className="card space-y-2">
          <p className="text-sm">{t('diagnosis.possible')}</p>
          <h3 className="text-lg font-bold">{match.problem}</h3>
          <h4 className="font-semibold">{t('diagnosis.matchSymptoms')}</h4>
          <p>{match.symptoms ?? t('diagnosis.notProvided')}</p>
          <h4 className="font-semibold">{t('diagnosis.action')}</h4>
          <p>{match.safeAction ?? t('diagnosis.notProvided')}</p>
        </article>
      ))}
      {result.escalate && <OfficerReferral />}
      {result.source && <p className="text-sm">{t('common.source')}: {result.source}</p>}
    </section>
  )
}
