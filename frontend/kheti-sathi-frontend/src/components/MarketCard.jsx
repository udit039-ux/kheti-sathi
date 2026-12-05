import { useLanguage } from '../context/language.js'
import { formatDate, formatNumber, isOlderThanDays } from '../lib/format.js'
import { cropLabel } from '../lib/locations.js'

export const OLD_PRICE_DAYS = 7

export default function MarketCard({ item }) {
  const { t, language } = useLanguage()
  return (
    <article className="card h-full">
      <h2 className="text-lg font-bold">{cropLabel(item.crop, language)}</h2>
      <p className="text-sm">{t('market.filter')}: {item.market}</p>
      <p className="mt-3 text-sm">{t('market.price')}</p>
      <p className="text-3xl font-bold text-leaf-700">{t('market.rs')} {formatNumber(item.price, language)}</p>
      <p className="mt-2 text-sm text-gray-600">{t('market.updated')}: {formatDate(item.date, language)}</p>
      {isOlderThanDays(item.date, OLD_PRICE_DAYS) && (
        <p className="mt-2 inline-block rounded-lg bg-amber-100 px-2 py-1 text-sm font-semibold text-amber-900">{t('market.old')}</p>
      )}
    </article>
  )
}
