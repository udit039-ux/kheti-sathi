import { LocateFixed } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../context/language.js'
import { LOCATIONS } from '../lib/locations.js'

export default function LocationPicker({ place, onChange }) {
  const { t, language } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  function locate() {
    setFailed(false)
    if (!navigator.geolocation) {
      setFailed(true)
      return
    }
    setBusy(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false)
        onChange({ id: 'mine', latitude: Number(coords.latitude.toFixed(4)), longitude: Number(coords.longitude.toFixed(4)) })
      },
      () => {
        setBusy(false)
        setFailed(true)
      },
      { timeout: 10000 },
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="block flex-1 space-y-1">
          <span className="font-semibold">{t('weather.location')}</span>
          <select
            className="field"
            value={place.id}
            aria-label={t('weather.location')}
            onChange={(e) => {
              const next = LOCATIONS.find((item) => item.id === e.target.value)
              if (next) onChange(next)
            }}
          >
            {place.id === 'mine' && <option value="mine">{t('weather.mine')}</option>}
            {LOCATIONS.map((item) => <option key={item.id} value={item.id}>{item[language]}</option>)}
          </select>
        </label>
        <button type="button" className="btn-light !min-h-12" onClick={locate} disabled={busy}>
          <LocateFixed aria-hidden className="h-5 w-5" />{busy ? t('common.loading') : t('weather.useMine')}
        </button>
      </div>
      {failed && <p role="alert" className="text-sm font-semibold text-red-700">{t('weather.locationError')}</p>}
    </div>
  )
}
