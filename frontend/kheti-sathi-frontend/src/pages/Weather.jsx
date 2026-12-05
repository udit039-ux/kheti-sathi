import { useEffect } from 'react'
import LocationPicker from '../components/LocationPicker.jsx'
import { ErrorMessage, Loading } from '../components/StateViews.jsx'
import SuitabilityCard from '../components/SuitabilityCard.jsx'
import WeatherCard from '../components/WeatherCard.jsx'
import { useLanguage } from '../context/language.js'
import { useAsync } from '../hooks/useAsync.js'
import { useLocationChoice } from '../hooks/useLocationChoice.js'
import { addActivity } from '../lib/activity.js'
import { formatDate, formatNumber } from '../lib/format.js'
import { getWeather } from '../services/weatherService.js'

export default function Weather() {
  const { t, language } = useLanguage()
  const [place, setPlace] = useLocationChoice()
  const { loading, data, error, retry } = useAsync(
    (signal) => getWeather(place, { signal }),
    `${place.latitude},${place.longitude}`,
  )
  const placeName = place[language] ?? t('weather.mine')

  // Record only successful lookups, once per result.
  useEffect(() => {
    if (data) addActivity('weather', place.en ?? `${place.latitude}, ${place.longitude}`)
  }, [data, place])

  const degrees = (value) => (value === null ? '—' : `${formatNumber(value, language)}°`)

  return (
    <div className="space-y-5">
      <h1 className="page-title">{t('weather.title')}</h1>
      <LocationPicker place={place} onChange={setPlace} />
      {loading && <Loading />}
      {error && <ErrorMessage error={error} title={t('weather.unavailable')} onRetry={retry} />}
      {data && (
        <>
          <section className="card">
            <h2 className="mb-3 text-lg font-bold">{placeName}</h2>
            <WeatherCard weather={data} />
          </section>
          <div className="grid gap-4 sm:grid-cols-2">
            <SuitabilityCard title={t('weather.spray')} assessment={data.spray} isStale={data.isStale} />
            <SuitabilityCard title={t('weather.harvest')} assessment={data.harvest} isStale={data.isStale} />
          </div>
          <section className="card">
            <h2 className="mb-2 text-lg font-bold">{t('weather.forecast')}</h2>
            {data.forecast.length === 0 ? (
              <p>{t('weather.noForecast')}</p>
            ) : (
              <ul className="divide-y divide-leaf-100">
                {data.forecast.map((day) => (
                  <li key={day.date} className="grid grid-cols-3 items-center gap-2 py-3">
                    <span className="font-semibold">{formatDate(day.date, language, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                    <span className="text-center">{degrees(day.max)} / {degrees(day.min)}</span>
                    <span className="text-right text-sm">
                      {t('weather.rain')}: {day.rainProbability === null ? '—' : `${formatNumber(day.rainProbability, language)}%`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
