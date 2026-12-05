import { cropLabel } from './locations.js'

/** Search matches the crop name in English or Nepali. */
export function filterPrices(prices, search, market) {
  const query = search.trim().toLowerCase()
  return prices.filter(
    (item) =>
      (!market || item.market === market) &&
      [item.crop, cropLabel(item.crop, 'en'), cropLabel(item.crop, 'ne')].some((name) =>
        name.toLowerCase().includes(query),
      ),
  )
}
