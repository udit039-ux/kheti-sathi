import { CloudRain, Thermometer } from 'lucide-react'
import { useLanguage } from '../context/language.js'
import { formatDateTime, formatNumber } from '../lib/format.js'
import { Notice } from './StateViews.jsx'

export default function WeatherCard({ weather }) {
  const { t, language } = useLanguage()
  const { temperature, rainProbability } = weather.current
  const values = [
    [Thermometer, 'weather.temperature', temperature, '°C'],
    [CloudRain, 'weather.rain', rainProbability, '%'],
  ]
  return (
    <div className="space-y-3">
      {weather.isStale && <Notice tone="warning">{t('weather.stale')}</Notice>}
      <dl className="grid grid-cols-2 gap-3">
        {values.map(([Icon, key, value, unit]) => (
          <div key={key} className="rounded-xl bg-leaf-50 p-3">
            <dt className="flex items-center gap-2 text-sm"><Icon aria-hidden className="h-4 w-4 shrink-0" />{t(key)}</dt>
            <dd className="text-3xl font-bold">{formatNumber(value, language)}{value !== null && unit}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-gray-600">
        {weather.updatedAt ? `${t('weather.updated')}: ${formatDateTime(weather.updatedAt, language)}` : t('weather.unknownTime')}
        {weather.source && ` · ${t('common.source')}: ${weather.source}`}
      </p>
    </div>
  )
}
