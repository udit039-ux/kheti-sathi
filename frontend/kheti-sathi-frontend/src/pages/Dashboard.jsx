import { useState } from 'react'
import { Link } from 'react-router-dom'
import FeatureGrid from '../components/FeatureGrid.jsx'
import { ErrorMessage, Loading } from '../components/StateViews.jsx'
import WeatherCard from '../components/WeatherCard.jsx'
import { useLanguage } from '../context/language.js'
import { useAsync } from '../hooks/useAsync.js'
import { useLocationChoice } from '../hooks/useLocationChoice.js'
import { readActivity } from '../lib/activity.js'
import { formatDateTime } from '../lib/format.js'
import { getWeather } from '../services/weatherService.js'

export default function Dashboard() {
  const { t, language } = useLanguage()
  const [place] = useLocationChoice()
  const [activity] = useState(readActivity)
  const weather = useAsync((signal) => getWeather(place, { signal }), `${place.latitude},${place.longitude}`)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">{t('dashboard.title')}</h1>
        <p>{t('dashboard.subtitle')}</p>
      </div>
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{t('dashboard.weather')} · {place[language] ?? t('weather.mine')}</h2>
          <Link to="/weather" className="font-semibold text-leaf-700 underline">{t('dashboard.fullForecast')}</Link>
        </div>
        {weather.loading && <Loading />}
        {weather.error && <ErrorMessage error={weather.error} title={t('weather.unavailable')} onRetry={weather.retry} />}
        {weather.data && <WeatherCard weather={weather.data} />}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">{t('dashboard.shortcuts')}</h2>
        <FeatureGrid ids={['diagnosis', 'market', 'assistant']} columns="sm:grid-cols-3" />
      </section>
      <section className="card">
        <h2 className="text-lg font-bold">{t('dashboard.recent')}</h2>
        <p className="text-sm text-gray-600">{t('dashboard.recentNote')}</p>
        {activity.length === 0 ? (
          <p className="mt-3">{t('dashboard.noRecent')}</p>
        ) : (
          <ul className="mt-3 divide-y divide-leaf-100">
            {activity.map((item, index) => (
              <li key={`${item.at}-${index}`} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="break-words"><strong>{t(`activity.${item.type}`)}:</strong> {item.detail}</span>
                <time dateTime={item.at} className="text-sm text-gray-600">{formatDateTime(item.at, language)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
