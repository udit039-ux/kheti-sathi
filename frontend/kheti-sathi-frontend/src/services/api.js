// One place for every call to the backend API.
const envBase = (import.meta.env.VITE_API_BASE_URL || '').trim()
const isLocalEnvUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(envBase)

export const API_BASE_URL = (
  !envBase || isLocalEnvUrl ? '/api/v1' : envBase
).replace(/\/+$/, '')

/** kind: 'offline' | 'timeout' | 'notReady' | 'server' | 'badResponse' */
export class ApiError extends Error {
  constructor(kind, status, detail) {
    super(detail || (status ? `${kind} (${status})` : kind))
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.detail = detail
  }
}

export async function request(path, { method = 'GET', body, params, signal, timeout = 15000 } = {}) {
  const query = params ? `?${new URLSearchParams(params)}` : ''
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeout)
  const forwardAbort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  signal?.addEventListener('abort', forwardAbort, { once: true })

  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  try {
    const response = await fetch(`${API_BASE_URL}${path}${query}`, {
      method,
      signal: controller.signal,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body && !isForm ? JSON.stringify(body) : body,
    })
    if (!response.ok) {
      const kind = response.status === 404 || response.status === 501 ? 'notReady' : 'server'
      let detail
      try {
        const errBody = await response.clone().json()
        if (typeof errBody?.error === 'string' && errBody.error.trim()) detail = errBody.error.trim()
        else if (typeof errBody?.detail === 'string' && errBody.detail.trim()) detail = errBody.detail.trim()
      } catch {
        // ignore non-JSON error bodies
      }
      throw new ApiError(kind, response.status, detail)
    }
    try {
      return await response.json()
    } catch (error) {
      if (controller.signal.aborted) throw error
      throw new ApiError('badResponse', response.status)
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (timedOut) throw new ApiError('timeout')
    if (signal?.aborted) throw error
    throw new ApiError('offline')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', forwardAbort)
  }
}
