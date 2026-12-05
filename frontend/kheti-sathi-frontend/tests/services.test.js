import { afterEach, describe, expect, it, vi } from 'vitest'
import { translations } from '../src/i18n/translations.js'
import { filterPrices } from '../src/lib/filterPrices.js'
import { request } from '../src/services/api.js'
import { parseChat } from '../src/services/chatService.js'
import { parseDiagnosis } from '../src/services/diagnosisService.js'
import { parsePrices } from '../src/services/marketService.js'
import { parseWeather } from '../src/services/weatherService.js'

afterEach(() => vi.unstubAllGlobals())

describe('translations', () => {
  it('has the same keys in English and Nepali', () => {
    expect(Object.keys(translations.ne)).toEqual(Object.keys(translations.en))
  })
})

describe('response checks', () => {
  it('rejects an empty chat reply', () => {
    expect(() => parseChat({ reply: ' ' })).toThrow('badResponse')
  })

  it('refers to an officer when nothing matches or escalation is unknown', () => {
    expect(parseDiagnosis({ matches: [] }).escalate).toBe(true)
    expect(parseDiagnosis({ matches: [{ problem: 'x' }] }).escalate).toBe(true)
    expect(parseDiagnosis({ matches: [{ problem: 'x', escalate: 'no' }] }).escalate).toBe(false)
    expect(parseDiagnosis({ matches: [{ problem: 'x', escalate: 'yes' }] }).escalate).toBe(true)
  })

  it('marks old or undated weather as stale', () => {
    const now = Date.parse('2026-01-02T12:00:00Z')
    const current = { temperature_c: 20, rain_probability_pct: 0 }
    expect(parseWeather({ current, updated_at: '2026-01-02T11:00:00Z' }, now).isStale).toBe(false)
    expect(parseWeather({ current, updated_at: '2026-01-01T11:00:00Z' }, now).isStale).toBe(true)
    expect(parseWeather({ current }, now).isStale).toBe(true)
  })

  it('does not turn missing weather numbers into zero', () => {
    expect(() => parseWeather({ current: { temperature_c: null, rain_probability_pct: '' } })).toThrow('badResponse')
  })

  it('accepts CSV-style prices and drops broken rows', () => {
    const good = { crop: 'potato', market: 'Test', date: '2026-01-01', price_per_kg: '10' }
    expect(parsePrices({ prices: [good, { ...good, price_per_kg: 'n/a' }] }).prices).toHaveLength(1)
    expect(parsePrices({ prices: [] }).prices).toEqual([])
    expect(() => parsePrices([])).toThrow('badResponse')
  })

  it('searches crops in Nepali and filters by market', () => {
    const prices = [{ crop: 'potato', market: 'A' }, { crop: 'tomato', market: 'B' }]
    expect(filterPrices(prices, 'आलु', '')).toEqual([prices[0]])
    expect(filterPrices(prices, '', 'B')).toEqual([prices[1]])
  })
})

describe('request errors', () => {
  it.each([[404, 'notReady'], [500, 'server']])('maps status %i to %s', async (status, kind) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })))
    await expect(request('/health')).rejects.toMatchObject({ kind })
  })

  it('reports an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))
    await expect(request('/health')).rejects.toMatchObject({ kind: 'offline' })
  })

  it('reports a non-JSON answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 200 })))
    await expect(request('/health')).rejects.toMatchObject({ kind: 'badResponse' })
  })
})
