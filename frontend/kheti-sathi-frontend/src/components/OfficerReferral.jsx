import { useLanguage } from '../context/language.js'
import { Notice } from './StateViews.jsx'

export default function OfficerReferral() {
  const { t } = useLanguage()
  return (
    <Notice tone="warning">
      <p className="font-bold">{t('officer.title')}</p>
      <p>{t('officer.text')}</p>
    </Notice>
  )
}
