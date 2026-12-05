import { request } from './api.js'
import { ensure, isObject } from './validate.js'

export async function getHealth({ signal } = {}) {
  const data = await request('/health', { signal, timeout: 6000 })
  ensure(isObject(data) && data.status === 'ok')
  return { imageDiagnosis: data.image_diagnosis === true }
}
