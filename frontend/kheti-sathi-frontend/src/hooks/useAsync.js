import { useCallback, useEffect, useRef, useState } from 'react'

/** Runs loader(signal) when `key` changes and tracks loading, data and error. */
export function useAsync(loader, key = '') {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ id: null, data: null, error: null })
  const loaderRef = useRef(loader)
  const id = `${key}#${attempt}`

  useEffect(() => {
    loaderRef.current = loader
  })

  useEffect(() => {
    const controller = new AbortController()
    loaderRef.current(controller.signal).then(
      (data) => !controller.signal.aborted && setState({ id, data, error: null }),
      (error) => !controller.signal.aborted && setState({ id, data: null, error }),
    )
    return () => controller.abort()
  }, [id])

  const loading = state.id !== id
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { loading, data: loading ? null : state.data, error: loading ? null : state.error, retry }
}
