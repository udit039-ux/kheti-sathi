// Helpers that stop unexpected backend data from being shown as real information.
import { ApiError } from './api.js'

export const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
export const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)

export function number(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export function flag(value) {
  if (value === true || value === false) return value
  const normalized = text(value)?.toLowerCase()
  if (normalized === 'yes' || normalized === 'true') return true
  if (normalized === 'no' || normalized === 'false') return false
  return null
}

export function ensure(condition) {
  if (!condition) throw new ApiError('badResponse')
}
