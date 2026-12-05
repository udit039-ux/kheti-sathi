import { request } from './api.js'
import { ensure, isObject, number, text } from './validate.js'

export function parsePrices(data) {
  ensure(isObject(data) && Array.isArray(data.prices))
  const prices = data.prices
    .filter(isObject)
    .map((row) => ({
      crop: text(row.crop),
      market: text(row.market),
      date: text(row.date),
      price: number(row.price_per_kg),
    }))
    // Rows missing any field, or with a non-positive price, are not shown.
    .filter((row) => row.crop && row.market && row.date && row.price > 0)
  ensure(data.prices.length === 0 || prices.length > 0)
  return { prices, source: text(data.source) }
}

export async function getMarketPrices({ signal } = {}) {
  return parsePrices(await request('/market-prices', { signal }))
}
