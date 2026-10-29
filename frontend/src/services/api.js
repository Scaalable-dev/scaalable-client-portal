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
    } else if (!message && status === 403) {
      message = 'Access denied (403). You may not have permission for this action, or your session has expired. Try logging out and back in.'
    } else if (!message && status === 404) {
      message = 'The requested resource was not found (404).'
    } else if (!message && error.code === 'ERR_NETWORK') {
      message = 'Cannot connect to the backend. Make sure the API service is running.'
    } else if (!message) {
      message = error.message || 'Something went wrong.'
    }
    return Promise.reject(new Error(message))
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
    const token = localStorage.getItem('cp_token')
    const cleanPath = path.startsWith('/api/') ? path.slice(4) : (path.startsWith('/') ? path : `/${path}`)
    try {
      const response = await axios.get(`${baseURL}${cleanPath}`, {
        responseType: 'blob',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      })
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = fileName || 'document'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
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
    }
  }
}
