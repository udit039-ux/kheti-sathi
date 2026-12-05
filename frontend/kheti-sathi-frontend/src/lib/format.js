export const localeFor = (language) => (language === 'ne' ? 'ne-NP' : 'en-GB')

export function formatDate(value, language, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  // Date-only strings are read as local dates so they never shift by a day.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(localeFor(language), options).format(date)
}

export const formatDateTime = (value, language) =>
  formatDate(value, language, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export const formatNumber = (value, language) =>
  value === null || value === undefined
    ? '—'
    : new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 1 }).format(value)

export function isOlderThanDays(value, days, now = Date.now()) {
  const time = Date.parse(`${value}T00:00:00`)
  return Number.isNaN(time) || now - time > days * 86400000
}
