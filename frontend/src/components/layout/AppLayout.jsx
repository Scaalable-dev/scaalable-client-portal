import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Bell, BriefcaseBusiness, Building2, ChevronDown, CreditCard, FileText, FolderKanban, Hexagon, LayoutDashboard, LifeBuoy, LogOut, Menu, Users, X, BarChart3 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { initials } from '../../utils/formatters'
import { api } from '../../services/api'
import SidebarLink from './SidebarLink'
import ErrorBoundary from '../ui/ErrorBoundary'

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const isAdmin = user?.role === 'ADMIN'

  const [pendingFeedbackCount, setPendingFeedbackCount] = useState(0)
  const [openTicketCount, setOpenTicketCount] = useState(0)

  useEffect(() => {
    let active = true
    async function loadAlerts() {
      try {
        if (isAdmin) {
          const [crs, tkts] = await Promise.all([
            api.get('/admin/change-requests').catch(() => []),
            api.get('/admin/tickets').catch(() => [])
          ])
          if (!active) return
          const pCr = (Array.isArray(crs) ? crs : []).filter(c => c.status === 'SUBMITTED' || c.status === 'IN_REVIEW').length
          const pTk = (Array.isArray(tkts) ? tkts : []).filter(t => t.status === 'OPEN' || t.status === 'IN_PROGRESS' || t.status === 'WAITING_FOR_CLIENT').length
          setPendingFeedbackCount(pCr)
          setOpenTicketCount(pTk)
        } else {
          const tkts = await api.get('/tickets').catch(() => [])
          if (!active) return
          const clientPendingTk = (Array.isArray(tkts) ? tkts : []).filter(t => t.status === 'WAITING_FOR_CLIENT').length
          setOpenTicketCount(clientPendingTk)
        }
      } catch {}
    }
    loadAlerts()
    return () => { active = false }
  }, [isAdmin, location.pathname])

  const nav = isAdmin ? [
    { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Clients', path: '/admin/clients', icon: Users },
    { label: 'Services', path: '/admin/services', icon: BriefcaseBusiness },
    { label: 'Projects', path: '/admin/projects', icon: FolderKanban, badge: pendingFeedbackCount, badgeColor: '#d97706' },
    { label: 'Documents', path: '/admin/documents', icon: FileText },
    { label: 'Payments', path: '/admin/payments', icon: CreditCard },
    { label: 'Reports', path: '/admin/reports', icon: BarChart3 },
    { label: 'Support & Tickets', path: '/admin/support', icon: LifeBuoy, badge: openTicketCount, badgeColor: '#ef4444' }
  ] : [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Services', path: '/services', icon: BriefcaseBusiness },
    { label: 'My Projects', path: '/projects', icon: FolderKanban },
    { label: 'Documents', path: '/documents', icon: FileText },
    { label: 'Payments', path: '/payments', icon: CreditCard },
    { label: 'Support & Helpdesk', path: '/support', icon: LifeBuoy, badge: openTicketCount, badgeColor: '#0082f9' }
  ]
  const title = (() => {
    if (location.pathname.includes('documents')) return 'Documents'
    if (location.pathname.includes('payments')) return 'Payments'
    if (location.pathname.includes('reports')) return 'Payment Reports'
    if (location.pathname.includes('services')) return 'Services'
    if (location.pathname.includes('projects/new')) return 'Create project'
    if (location.pathname.includes('projects')) return 'Projects'
    if (location.pathname.includes('clients')) return 'Clients'
    if (location.pathname.includes('support')) return 'Communication & Support'
    if (location.pathname.includes('account')) return 'Profile'
    return 'Dashboard'
  })()
  function goNav(item) {
    navigate(item.path)
    setMobileOpen(false)
  }
  function isNavActive(item) {
    const p = location.pathname
    if (item.label.includes('Projects') || item.path === '/projects' || item.path === '/admin/projects') {
      return p.startsWith('/projects') || p.startsWith('/admin/projects')
    }
    if (item.label === 'Documents') {
      return p === '/documents' || p === '/admin/documents'
    }
    if (item.label === 'Payments') {
      return p === '/payments' || p === '/admin/payments'
    }
    if (item.path.includes('/support')) {
      return p.includes('/support') && !p.startsWith('/projects')
    }
    return p === item.path || (item.path !== '/' && p.startsWith(item.path + '/'))
  }
  return <div className="app-shell">
    {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><div className="brand-symbol"><img src="/scaalable-logo.png" alt="Scaalable" style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'contain' }}/></div><div><b>SCAALABLE</b><span>CLIENT PORTAL</span></div><button className="sidebar-close icon-button" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
      <div className="workspace-switch"><div className="workspace-logo"><Building2 size={16}/></div><div><b>{isAdmin ? 'Admin workspace' : user?.companyName || 'Client workspace'}</b><small>{isAdmin ? 'Administrator' : 'Client account'}</small></div></div>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="sidebar-nav">{nav.map((item, index) => <SidebarLink key={`${item.label}-${index}`} item={item} active={isNavActive(item)} onClick={() => goNav(item)}/>)}</nav>
      <div className="sidebar-spacer"/>
      <div className="sidebar-profile"><div className="user-avatar">{initials(user?.companyName || user?.email)}</div><div className="sidebar-profile-copy"><b>{user?.companyName || (isAdmin ? 'Administrator' : 'Client')}</b><span>{user?.email}</span></div><button className="icon-button" title="Sign out" onClick={() => { logout(); navigate('/login') }}><LogOut size={17}/></button></div>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <button className="mobile-menu icon-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20}/></button>
        <div className="breadcrumb">Workspace <span>/</span> <b>{title}</b></div>
        <div className="topbar-actions">
          <span className="system-status"><i/> System online</span>
          <button
            className="icon-button notification-button"
            aria-label="Notifications"
            title={isAdmin && (pendingFeedbackCount > 0 || openTicketCount > 0) ? `${pendingFeedbackCount} change requests & ${openTicketCount} tickets need review` : 'Notifications'}
            onClick={() => {
              if (isAdmin) {
                if (pendingFeedbackCount > 0) {
                  navigate('/admin/support?tab=feedback')
                } else {
                  navigate('/admin/support')
                }
              }
            }}
          >
            <Bell size={18}/>
            {(pendingFeedbackCount > 0 || openTicketCount > 0) && <i style={{ background: '#ef4444' }}/>}
          </button>
          <button className="top-user" onClick={() => navigate('/account')}>
            <span className="top-user-avatar">{initials(user?.companyName || user?.email)}</span>
            <span>{user?.companyName || (isAdmin ? 'Admin' : 'Client')}</span>
            <ChevronDown size={13}/>
          </button>
        </div>
      </header>
      <div className="page-content">
        <ErrorBoundary inline resetKey={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </div>
      <footer className="app-footer"><span>© 2026 Scaalable</span><span><i/> All systems operational</span></footer>
    </main>
  </div>
}
