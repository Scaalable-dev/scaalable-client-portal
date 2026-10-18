import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' })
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
    setBusy(true)
    setError('')
    try {
      const user = await login(form, mode)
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

      <form onSubmit={submit} className="auth-fields">
        <label className="input-with-icon">
          <Mail size={19} aria-hidden="true" />
          <input type="email" required autoComplete="username" placeholder="Email address" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="input-with-icon">
          <LockKeyhole size={19} aria-hidden="true" />
          <input type={showPassword ? 'text' : 'password'} required autoComplete={mode === 'ADMIN' ? 'current-password' : 'current-password'} placeholder="Password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
          <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        </label>
        <div className="auth-options">
          <label><input type="checkbox" /> Remember me</label>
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
