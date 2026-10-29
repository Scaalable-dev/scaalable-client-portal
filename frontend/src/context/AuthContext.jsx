import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'

const AuthContext = createContext(null)

function readStoredUser() {
  try { return JSON.parse(localStorage.getItem('cp_user') || 'null') } catch { return null }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)
  const [loading] = useState(false)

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
    localStorage.setItem('cp_token', response.token)
    localStorage.setItem('cp_user', JSON.stringify(profile))
    setUser(profile)
    return profile
  }

  async function register(payload) {
    return api.post('/auth/register', payload, { public: true })
  }

  function logout() {
    localStorage.removeItem('cp_token')
    localStorage.removeItem('cp_user')
    setUser(null)
  }

  useEffect(() => {
    function handleUnauthorized() {
      logout()
    }
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
