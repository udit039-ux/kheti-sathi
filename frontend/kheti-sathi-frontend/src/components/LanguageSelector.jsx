import { useLanguage } from '../context/language.js'

export default function LanguageSelector() {
  const { language, setLanguage, t } = useLanguage()
  return (
    <div role="group" aria-label={t('language.label')} className="inline-flex shrink-0 rounded-xl border border-leaf-200 bg-white p-1">
      {[['ne', 'नेपाली'], ['en', 'English']].map(([code, label]) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={language === code}
          onClick={() => setLanguage(code)}
          className={`rounded-lg px-2.5 py-1.5 text-sm font-semibold ${language === code ? 'bg-leaf-600 text-white' : 'text-leaf-700'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
