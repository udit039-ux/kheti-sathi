// localStorage can be blocked or hold old data, so every access is guarded.
export function readStored(key, fallback, isValid = () => true) {
  try {
    const raw = window.localStorage.getItem(`kheti:${key}`)
    if (raw === null) return fallback
    const value = JSON.parse(raw)
    return isValid(value) ? value : fallback
  } catch {
    return fallback
  }
}

export function writeStored(key, value) {
  try {
    window.localStorage.setItem(`kheti:${key}`, JSON.stringify(value))
  } catch {
    // Storage full or unavailable: the app still works for this visit.
  }
}
