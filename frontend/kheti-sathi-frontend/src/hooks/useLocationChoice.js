import { useState } from 'react'
import { LOCATIONS } from '../lib/locations.js'
import { readStored, writeStored } from '../lib/storage.js'

const isPlace = (value) =>
  value && typeof value.id === 'string' && Number.isFinite(value.latitude) && Number.isFinite(value.longitude)

export function useLocationChoice() {
  const [place, setPlace] = useState(() => readStored('location', LOCATIONS[0], isPlace))
  const choose = (next) => {
    setPlace(next)
    writeStored('location', next)
  }
  return [place, choose]
}
