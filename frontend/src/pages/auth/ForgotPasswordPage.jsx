import { Link } from 'react-router-dom'
import { ArrowLeft, Mail } from 'lucide-react'
export default function ForgotPasswordPage() {
  return <div className="auth-card"><div className="auth-card-icon"><Mail size={21}/></div><h2>Forgot password?</h2><p className="auth-subtitle">Password recovery is not configured in the current backend. Contact the administrator to reset your account.</p><Link className="button button-primary auth-submit link-button" to="/login"><ArrowLeft size={16}/> Back to login</Link></div>
}
