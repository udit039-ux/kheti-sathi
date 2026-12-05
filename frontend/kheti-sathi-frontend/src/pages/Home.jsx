import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import farmer from '../assets/farmer.svg'
import FeatureGrid from '../components/FeatureGrid.jsx'
import { useLanguage } from '../context/language.js'

export default function Home() {
  const { t } = useLanguage()
  const email = import.meta.env.VITE_CONTACT_EMAIL
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-8">
      <section className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <h1 className="text-4xl font-extrabold text-leaf-700 lg:text-5xl">{t('home.title')}</h1>
          <p className="mt-4 text-lg">{t('home.subtitle')}</p>
          <Link to="/dashboard" className="btn mt-6">
            {t('common.getStarted')}<ArrowRight aria-hidden className="h-5 w-5" />
          </Link>
        </div>
        <img src={farmer} alt={t('home.art')} width="480" height="380" className="h-auto w-full" />
      </section>
      <section id="features" className="scroll-mt-4">
        <h2 className="mb-4 text-2xl font-bold">{t('home.featuresTitle')}</h2>
        <FeatureGrid />
      </section>
      <section id="contact" className="card scroll-mt-4">
        <h2 className="text-2xl font-bold">{t('home.contactTitle')}</h2>
        <p className="mt-2">{t('home.contactText')}</p>
        <p className="mt-2">
          {email ? (
            <a className="font-semibold text-leaf-700 underline" href={`mailto:${email}`}>{t('home.contactEmail')}</a>
          ) : t('home.contactNone')}
        </p>
      </section>
    </div>
  )
}
