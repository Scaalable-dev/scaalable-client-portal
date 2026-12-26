import axios from 'axios'

const baseURL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api').replace(/\/$/, '')
const client = axios.create({ baseURL, timeout: 20000 })

client.interceptors.request.use(config => {
  const token = localStorage.getItem('cp_token')
  if (token && !config.public) config.headers.Authorization = `Bearer ${token}`
  delete config.public
  return config
})

client.interceptors.response.use(
  response => response.data,
  error => {
    const status = error.response?.status
    const retryAfterHeader = error.response?.headers?.['retry-after']
    const retryAfter = Number(error.response?.data?.retryAfterSeconds || retryAfterHeader || 0)
    const serverMessage = error.response?.data?.message || error.response?.data?.error || error.response?.data?.detail
    let message = serverMessage
    if (status === 401) {
      localStorage.removeItem('cp_token')
      localStorage.removeItem('cp_user')
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('auth:unauthorized'))
      }
      if (!message) {
        message = 'Your session has expired or credentials are invalid. Please sign in again.'
      }
    } else if (!message && status === 429) {
      message = retryAfter > 0
        ? `Too many requests. Please wait ${retryAfter} seconds and try again.`
        : 'Too many attempts. Please wait a minute and try again.'
    } else if (!message && status === 403) {
      message = 'Access denied (403). You may not have permission for this action.'
    } else if (!message && status === 404) {
      message = 'The requested resource was not found (404).'
    } else if (!message && error.code === 'ECONNABORTED') {
      message = 'Request timed out. Please check your connection and try again.'
    } else if (!message && error.code === 'ERR_NETWORK') {
      message = 'Cannot connect to the backend. Make sure the API service is running.'
    } else if (!message) {
      message = error.message || 'Something went wrong.'
    }
    const err = new Error(message)
    err.status = status
    err.retryAfter = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null
    err.fieldErrors = error.response?.data?.fieldErrors || null
    return Promise.reject(err)
  }
)

export const api = {
  get: (path, config = {}) => client.get(path, config),
  post: (path, data, config = {}) => client.post(path, data, config),
  patch: (path, data, config = {}) => client.patch(path, data, config),
  put: (path, data, config = {}) => client.put(path, data, config),
  delete: (path, config = {}) => client.delete(path, config),
  upload: (path, formData, config = {}) => client.post(path, formData, {
    ...config, headers: { ...(config.headers || {}), 'Content-Type': 'multipart/form-data' }
  }),
  async download(path, fileName) {
    if (!path || typeof path !== 'string') {
      throw new Error('Invalid download path.')
    }
    const token = localStorage.getItem('cp_token')
    const cleanPath = path.startsWith('/api/') ? path.slice(4) : (path.startsWith('/') ? path : `/${path}`)
    let objectUrl = null
    try {
      const response = await axios.get(`${baseURL}${cleanPath}`, {
        responseType: 'blob',
        timeout: 30000,
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      })
      objectUrl = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = fileName || 'document'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('cp_token')
        localStorage.removeItem('cp_user')
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('auth:unauthorized'))
        }
      }
      if (err.response && err.response.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const json = JSON.parse(text)
          throw new Error(json.message || json.error || 'Failed to download file.')
        } catch (parseErr) {
          if (parseErr.message && !parseErr.message.includes('JSON')) {
            throw parseErr
          }
        }
      }
      throw err
    } finally {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }
}
