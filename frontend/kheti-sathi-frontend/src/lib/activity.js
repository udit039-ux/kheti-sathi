import { readStored, writeStored } from './storage.js'

const isList = (value) =>
  Array.isArray(value) &&
  value.every((item) => item && typeof item.type === 'string' && typeof item.detail === 'string' && item.at)

export const readActivity = () => readStored('activity', [], isList)

export function addActivity(type, detail) {
  const entry = { type, detail: detail.slice(0, 80), at: new Date().toISOString() }
  // Repeating the latest action moves its time forward instead of adding a duplicate.
  const older = readActivity().filter((item, i) => i > 0 || item.type !== entry.type || item.detail !== entry.detail)
  writeStored('activity', [entry, ...older].slice(0, 8))
}
