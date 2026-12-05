import { useState } from 'react'
import MarketCard from '../components/MarketCard.jsx'
import { ErrorMessage, Loading, Notice } from '../components/StateViews.jsx'
import { useLanguage } from '../context/language.js'
import { useAsync } from '../hooks/useAsync.js'
import { filterPrices } from '../lib/filterPrices.js'
import { getMarketPrices } from '../services/marketService.js'

export default function Market() {
  const { t } = useLanguage()
  const [search, setSearch] = useState('')
  const [market, setMarket] = useState('')
  const { loading, data, error, retry } = useAsync((signal) => getMarketPrices({ signal }), 'prices')
  const prices = data?.prices ?? []
  const markets = [...new Set(prices.map((item) => item.market))].sort()
  const visible = filterPrices(prices, search, market)

  return (
    <div className="space-y-5">
      <h1 className="page-title">{t('market.title')}</h1>
      {loading && <Loading />}
      {error && <ErrorMessage error={error} title={t('market.empty')} onRetry={retry} />}
      {data && prices.length === 0 && <Notice>{t('market.empty')}</Notice>}
      {prices.length > 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold">{t('market.search')}</span>
              <input type="search" aria-label={t('market.search')} className="field" value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold">{t('market.filter')}</span>
              <select className="field" aria-label={t('market.filter')} value={market} onChange={(e) => setMarket(e.target.value)}>
                <option value="">{t('market.all')}</option>
                {markets.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          </div>
          {visible.length === 0 ? (
            <Notice>{t('market.noMatch')}</Notice>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((item, index) => (
                <li key={`${item.crop}-${item.market}-${item.date}-${index}`}><MarketCard item={item} /></li>
              ))}
            </ul>
          )}
          {data.source && <p className="text-sm">{t('common.source')}: {data.source}</p>}
        </>
      )}
    </div>
  )
}
