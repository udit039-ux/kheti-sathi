import { CloudSun, MessageCircle, Sprout, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../context/language.js'

const FEATURES = [
  ['diagnosis', Sprout],
  ['weather', CloudSun],
  ['market', Store],
  ['assistant', MessageCircle],
]

export default function FeatureGrid({ ids = FEATURES.map(([id]) => id), columns = 'sm:grid-cols-2 lg:grid-cols-4' }) {
  const { t } = useLanguage()
  return (
    <ul className={`grid gap-4 ${columns}`}>
      {FEATURES.filter(([id]) => ids.includes(id)).map(([id, Icon]) => (
        <li key={id}>
          <Link to={`/${id}`} className="card block h-full hover:border-leaf-600">
            <Icon aria-hidden className="mb-3 h-10 w-10 rounded-xl bg-leaf-100 p-2 text-leaf-700" />
            <h3 className="font-bold">{t(`feature.${id}.title`)}</h3>
            <p className="mt-1 text-sm">{t(`feature.${id}.text`)}</p>
          </Link>
        </li>
      ))}
    </ul>
  )
}
