import FeatureGrid from '../components/FeatureGrid.jsx'
import { useLanguage } from '../context/language.js'

export default function About() {
  const { t } = useLanguage()
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <h1 className="page-title">{t('about.title')}</h1>
      <div className="grid gap-4 md:grid-cols-3">
        {['what', 'why', 'how'].map((id) => (
          <section key={id} className="card">
            <h2 className="mb-2 text-lg font-bold">{t(`about.${id}`)}</h2>
            <p>{t(`about.${id}Text`)}</p>
          </section>
        ))}
      </div>
      <h2 className="text-xl font-bold">{t('about.features')}</h2>
      <FeatureGrid />
    </div>
  )
}
