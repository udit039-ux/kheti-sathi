import { Link } from 'react-router-dom'
import { useLanguage } from '../context/language.js'

export default function NotFound() {
  const { t } = useLanguage()
  return (
    <div className="px-4 py-16 text-center">
      <h1 className="page-title mb-5">{t('notFound.title')}</h1>
      <Link to="/" className="btn">{t('notFound.back')}</Link>
    </div>
  )
}
