import { Outlet } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'

export default function AuthLayout() {
  return (
    <div className="auth-layout auth-layout-centered">
      <header className="auth-centered-header">
        <div className="auth-brand-mark">
          <img src="/scaalable-logo.png" alt="Scaalable" style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'contain' }} />
        </div>
        <div className="auth-centered-brand-name">SCAALABLE</div>
        <p>Client Portal &amp; Workspace</p>
      </header>
      <main className="auth-form-side">
        <Outlet />
      </main>
      <footer className="auth-centered-footer">
        <span>© 2026 Scaalable</span>
        <span><ShieldCheck size={13} /> Secure client workspace</span>
      </footer>
    </div>
  )
}
