import { Outlet } from 'react-router-dom'
import { Hexagon, ShieldCheck } from 'lucide-react'

export default function AuthLayout() {
  return (
    <div className="auth-layout auth-layout-centered">
      <header className="auth-centered-header">
        <div className="auth-brand-mark"><Hexagon size={25} fill="currentColor" strokeWidth={1.8} /></div>
        <div className="auth-centered-brand-name">Client Portal</div>
        <p>Client Management Portal</p>
      </header>
      <main className="auth-form-side">
        <Outlet />
      </main>
      <footer className="auth-centered-footer">
        <span>© 2026 Client Portal</span>
        <span><ShieldCheck size={13} /> Secure client workspace</span>
      </footer>
    </div>
  )
}
