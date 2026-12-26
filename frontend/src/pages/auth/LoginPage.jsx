import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { validateLoginForm } from '../../utils/validators'

const REMEMBER_EMAIL_KEY = 'cp_remembered_email'

export default function LoginPage() {
  const savedEmail = (() => {
    try { return localStorage.getItem(REMEMBER_EMAIL_KEY) || '' } catch { return '' }
  })()

  const [form, setForm] = useState({ email: savedEmail, password: '' })
  const [rememberMe, setRememberMe] = useState(Boolean(savedEmail))
  const [mode, setMode] = useState('CLIENT')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  async function submit(event) {
    event.preventDefault()
    const trimmedEmail = form.email.trim()
    const errs = validateLoginForm({ email: trimmedEmail, password: form.password })
    if (Object.keys(errs).length > 0) {
      setError(Object.values(errs)[0])
      return
    }

    setBusy(true)
    setError('')
    try {
      const user = await login({ email: trimmedEmail.toLowerCase(), password: form.password }, mode)
      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail.toLowerCase())
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY)
        }
      } catch {}
      toast('Login successful.')
      const destination = location.state?.from?.pathname
      navigate(destination || (user.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard'), { replace: true })
    } catch (e) {
      setError(e.message || 'Unable to sign in. Please check your credentials.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-card auth-login-card">
      <h1 className="auth-login-title">{mode === 'ADMIN' ? 'Admin Login' : 'Client Login'}</h1>
      <p className="auth-subtitle">Manage projects, documents and payments.</p>

      <div className="auth-role-tabs" role="tablist" aria-label="Login type">
        <button type="button" role="tab" aria-selected={mode === 'CLIENT'} className={mode === 'CLIENT' ? 'selected' : ''} onClick={() => { setMode('CLIENT'); setError('') }}>Client Login</button>
        <button type="button" role="tab" aria-selected={mode === 'ADMIN'} className={mode === 'ADMIN' ? 'selected' : ''} onClick={() => { setMode('ADMIN'); setError('') }}>Admin Login</button>
      </div>

      {error && <div className="inline-error" role="alert">{error}</div>}

      <form onSubmit={submit} className="auth-fields" noValidate>
        <label className="input-with-icon" htmlFor="login-email">
          <Mail size={19} aria-hidden="true" />
          <input
            id="login-email"
            type="email"
            required
            aria-label="Email address"
            autoComplete="username"
            placeholder="Email address"
            value={form.email}
            onChange={e => { setForm({ ...form, email: e.target.value }); if (error) setError('') }}
          />
        </label>
        <label className="input-with-icon" htmlFor="login-password">
          <LockKeyhole size={19} aria-hidden="true" />
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            required
            aria-label="Password"
            autoComplete="current-password"
            placeholder="Password"
            value={form.password}
            onChange={e => { setForm({ ...form, password: e.target.value }); if (error) setError('') }}
          />
          <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </label>
        <div className="auth-options">
          <label>
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={e => setRememberMe(e.target.checked)}
            /> Remember me
          </label>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
        <button className="button button-primary auth-submit" disabled={busy} type="submit">
          <span>{busy ? 'Signing in…' : 'Login'}</span><ArrowRight size={20} />
        </button>
      </form>
      {mode === 'CLIENT' && <div className="auth-bottom">Don&apos;t have an account? <Link to="/register">Register as Client</Link></div>}
      {mode === 'ADMIN' && <p className="auth-admin-note">Use the administrator credentials configured in your backend <code>.env</code> file.</p>}
    </section>
  )
}
