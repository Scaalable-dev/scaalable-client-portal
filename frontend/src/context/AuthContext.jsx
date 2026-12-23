import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../services/api'
import { useToast } from './ToastContext'

const AuthContext = createContext(null)

function parseJwtPayload(token) {
  try {
    const parts = String(token || '').split('.')
    if (parts.length !== 3) return null
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

function getTokenRemainingMs(token) {
  const payload = parseJwtPayload(token)
  if (!payload || typeof payload.exp !== 'number') return 0
  return payload.exp * 1000 - Date.now()
}

function readStoredUser({ cleanExpired = false } = {}) {
  try {
    const token = localStorage.getItem('cp_token')
    const rawUser = localStorage.getItem('cp_user')
    if (!token || !rawUser) {
      return null
    }
    if (getTokenRemainingMs(token) <= 10_000) {
      if (cleanExpired) {
        localStorage.removeItem('cp_token')
        localStorage.removeItem('cp_user')
      }
      return null
    }
    return JSON.parse(rawUser)
  } catch {
    if (cleanExpired) {
      localStorage.removeItem('cp_token')
      localStorage.removeItem('cp_user')
    }
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser({ cleanExpired: true }))
  const [loading] = useState(false)
  const refreshingRef = useRef(false)
  const userRef = useRef(user)
  userRef.current = user
  const toast = useToast()

  const logout = useCallback(() => {
    localStorage.removeItem('cp_token')
    localStorage.removeItem('cp_user')
    setUser(null)
  }, [])

  const silentRefreshIfNeeded = useCallback(async () => {
    if (refreshingRef.current) return
    const token = localStorage.getItem('cp_token')
    if (!token) return

    const remainingMs = getTokenRemainingMs(token)
    if (remainingMs <= 10_000) {
      logout()
      return
    }

    // Refresh silently when less than 6 hours remain of the 12-hour JWT window
    const refreshThresholdMs = 6 * 60 * 60 * 1000
    if (remainingMs > refreshThresholdMs) return

    refreshingRef.current = true
    try {
      const response = await api.post('/auth/refresh', {})
      if (response?.token) {
        const profile = {
          role: response.role || 'CLIENT',
          clientId: response.clientId ?? null,
          email: response.email || '',
          companyName: response.companyName || ''
        }
        localStorage.setItem('cp_user', JSON.stringify(profile))
        localStorage.setItem('cp_token', response.token)
        setUser(profile)
      }
    } catch {
      // 401 handler in api.js will trigger auth:unauthorized -> logout() cleanly
    } finally {
      refreshingRef.current = false
    }
  }, [logout])

  async function login(credentials, expectedRole = 'CLIENT') {
    const response = await api.post('/auth/login', credentials, { public: true })
    const actualRole = response.role || 'CLIENT'
    if (actualRole !== expectedRole) {
      throw new Error(expectedRole === 'ADMIN'
        ? 'These credentials are not an administrator account. Check ADMIN_EMAIL and ADMIN_PASSWORD in the backend .env file.'
        : 'This is an administrator account. Choose Admin Login to continue.')
    }
    if (!response.token) throw new Error('The server did not return an authentication token.')
    const profile = {
      role: actualRole,
      clientId: response.clientId,
      email: response.email || credentials.email,
      companyName: response.companyName || ''
    }
    localStorage.setItem('cp_user', JSON.stringify(profile))
    localStorage.setItem('cp_token', response.token)
    setUser(profile)
    return profile
  }

  async function register(payload) {
    return api.post('/auth/register', payload, { public: true })
  }

  useEffect(() => {
    function handleUnauthorized() {
      const wasSignedIn = Boolean(userRef.current)
      logout()
      if (wasSignedIn) {
        toast('Your session expired. Please sign in again.', 'info')
      }
    }
    function handleStorage(e) {
      if (e.storageArea !== localStorage) return
      if (e.key === 'cp_token') {
        if (!e.newValue) {
          setUser(null)
          return
        }
        const nextUser = readStoredUser()
        if (nextUser) {
          setUser(nextUser)
        }
      } else if (e.key === 'cp_user' && !e.newValue && !localStorage.getItem('cp_token')) {
        setUser(null)
      }
    }
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized)
      window.removeEventListener('storage', handleStorage)
    }
  }, [logout, toast])

  useEffect(() => {
    if (!user) return
    silentRefreshIfNeeded()

    const interval = setInterval(silentRefreshIfNeeded, 15 * 60 * 1000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        silentRefreshIfNeeded()
      }
    }
    const onFocus = () => silentRefreshIfNeeded()

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
    }
  }, [user, silentRefreshIfNeeded])

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
