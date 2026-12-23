import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { validateRegisterForm } from '../../utils/validators'

const initial = { companyName: '', companyAddress: '', city: '', phone: '', email: '', password: '' }

export default function RegisterPage() {
  const [form, setForm] = useState(initial)
  const [fieldErrors, setFieldErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  function update(key, value) {
    setForm(old => ({ ...old, [key]: value }))
    setFieldErrors(old => {
      if (!old[key]) return old
      const next = { ...old }
      delete next[key]
      return next
    })
    if (error) setError('')
  }

  function handlePhoneChange(rawValue) {
    const digitsOnly = rawValue.replace(/\D/g, '').slice(0, 15)
    update('phone', digitsOnly)
    if (rawValue !== digitsOnly) {
      setFieldErrors(old => ({ ...old, phone: 'Only digits (0–9) are allowed in the phone number.' }))
    }
  }

  async function submit(e) {
    e.preventDefault()
    const clientErrors = validateRegisterForm(form)
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      setError(Object.values(clientErrors)[0])
      return
    }

    setBusy(true)
    setError('')
    setFieldErrors({})
    try {
      await register({
        companyName: form.companyName.trim(),
        companyAddress: form.companyAddress.trim(),
        city: form.city.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password
      })
      setSuccess(true)
    } catch (e) {
      if (e.fieldErrors) {
        setFieldErrors(e.fieldErrors)
      }
      setError(e.message || 'Could not create your account.')
    } finally {
      setBusy(false)
    }
  }

  if (success) {
    return (
      <div className="auth-card success-card">
        <div className="success-icon"><CheckCircle2 size={26} /></div>
        <h2>Account created</h2>
        <p className="auth-subtitle">Your registration was successful. Sign in to continue to your workspace.</p>
        <button className="button button-primary auth-submit" onClick={() => navigate('/login')}>
          Continue to login <ArrowRight size={17} />
        </button>
      </div>
    )
  }

  const fieldErrorStyle = { color: '#dc2626', fontSize: '11.5px', fontWeight: 500, marginTop: '3px' }

  return (
    <div className="auth-card auth-card-register">
      <div className="auth-card-icon"><Building2 size={21} /></div>
      <h2>Create your account</h2>
      <p className="auth-subtitle">Register to book services and manage your projects.</p>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <form className="auth-fields" onSubmit={submit} noValidate>
        <label className="form-field" htmlFor="reg-company">
          <span>Company name</span>
          <input
            id="reg-company"
            required
            maxLength={100}
            value={form.companyName}
            onChange={e => update('companyName', e.target.value)}
            placeholder="Enter company name"
          />
          {fieldErrors.companyName && <small style={fieldErrorStyle}>{fieldErrors.companyName}</small>}
        </label>

        <label className="form-field" htmlFor="reg-address">
          <span>Company address</span>
          <input
            id="reg-address"
            required
            maxLength={255}
            value={form.companyAddress}
            onChange={e => update('companyAddress', e.target.value)}
            placeholder="Enter address"
          />
          {fieldErrors.companyAddress && <small style={fieldErrorStyle}>{fieldErrors.companyAddress}</small>}
        </label>

        <div className="form-two">
          <label className="form-field" htmlFor="reg-city">
            <span>City</span>
            <input
              id="reg-city"
              required
              maxLength={50}
              value={form.city}
              onChange={e => update('city', e.target.value)}
              placeholder="Enter city"
            />
            {fieldErrors.city && <small style={fieldErrorStyle}>{fieldErrors.city}</small>}
          </label>

          <label className="form-field" htmlFor="reg-phone">
            <span>Phone number</span>
            <input
              id="reg-phone"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{10,15}"
              required
              maxLength={15}
              value={form.phone}
              onChange={e => handlePhoneChange(e.target.value)}
              placeholder="10–15 digits only"
            />
            {fieldErrors.phone && <small style={fieldErrorStyle}>{fieldErrors.phone}</small>}
          </label>
        </div>

        <label className="form-field" htmlFor="reg-email">
          <span>Email address</span>
          <input
            id="reg-email"
            required
            type="email"
            maxLength={100}
            autoComplete="email"
            value={form.email}
            onChange={e => update('email', e.target.value)}
            placeholder="name@company.com"
          />
          {fieldErrors.email && <small style={fieldErrorStyle}>{fieldErrors.email}</small>}
        </label>

        <label className="form-field" htmlFor="reg-password">
          <span>Password</span>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              id="reg-password"
              required
              minLength={8}
              maxLength={100}
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.password}
              onChange={e => update('password', e.target.value)}
              placeholder="Min 8 chars, include letter & number"
              style={{ width: '100%', paddingRight: '40px' }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={{
                position: 'absolute',
                right: '10px',
                background: 'transparent',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                display: 'inline-flex',
                padding: '4px'
              }}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {fieldErrors.password && <small style={fieldErrorStyle}>{fieldErrors.password}</small>}
        </label>

        <button className="button button-primary auth-submit" disabled={busy}>
          {busy ? 'Registering…' : 'Register'}<ArrowRight size={17} />
        </button>
      </form>
      <div className="auth-bottom">Already have an account? <Link to="/login">Login</Link></div>
    </div>
  )
}
