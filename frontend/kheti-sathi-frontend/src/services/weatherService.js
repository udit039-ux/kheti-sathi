import { request } from './api.js'
import { ensure, flag, isObject, number, text } from './validate.js'

export const STALE_AFTER_HOURS = 6

function parseSuitability(value) {
  if (!isObject(value)) return { suitable: null, reason: null }
  return { suitable: flag(value.suitable), reason: text(value.reason) }
}

export function parseWeather(data, now = Date.now()) {
  ensure(isObject(data) && isObject(data.current))
  const current = {
    temperature: number(data.current.temperature_c),
    rainProbability: number(data.current.rain_probability_pct),
  }
  ensure(current.temperature !== null || current.rainProbability !== null)

  const forecast = (Array.isArray(data.forecast) ? data.forecast : [])
    .filter((day) => isObject(day) && text(day.date))
    .map((day) => ({
      date: text(day.date),
      max: number(day.temp_max_c),
      min: number(day.temp_min_c),
      rainProbability: number(day.rain_probability_pct),
    }))

  const updatedTime = Date.parse(data.updated_at)
  const updatedAt = Number.isNaN(updatedTime) ? null : data.updated_at
  // A forecast with no timestamp cannot be trusted as fresh.
  const isStale =
    data.is_stale === true || updatedAt === null || now - updatedTime > STALE_AFTER_HOURS * 3600000

  return {
    current,
    forecast,
    updatedAt,
    isStale,
    spray: parseSuitability(data.spray),
    harvest: parseSuitability(data.harvest),
    source: text(data.source),
  }
}

export async function getWeather({ latitude, longitude }, { signal } = {}) {
  const data = await request('/weather', { params: { latitude, longitude }, signal })
  return parseWeather(data)
}
