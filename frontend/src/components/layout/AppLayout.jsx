import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { Bell, BriefcaseBusiness, Building2, ChevronDown, CreditCard, FileText, FolderKanban, Hexagon, LayoutDashboard, LogOut, Menu, Users, X, BarChart3 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { initials } from '../../utils/formatters'
import SidebarLink from './SidebarLink'

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const isAdmin = user?.role === 'ADMIN'
  const nav = isAdmin ? [
    { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Clients', path: '/admin/clients', icon: Users },
    { label: 'Services', path: '/admin/services', icon: BriefcaseBusiness },
    { label: 'Projects', path: '/admin/projects', icon: FolderKanban },
    { label: 'Documents', path: '/admin/documents', icon: FileText },
    { label: 'Payments', path: '/admin/payments', icon: CreditCard },
    { label: 'Reports', path: '/admin/reports', icon: BarChart3 }
  ] : [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Services', path: '/services', icon: BriefcaseBusiness },
    { label: 'My Projects', path: '/projects', icon: FolderKanban },
    { label: 'Documents', path: '/documents', icon: FileText },
    { label: 'Payments', path: '/payments', icon: CreditCard }
  ]
  const title = (() => {
    if (location.pathname.includes('documents')) return 'Documents'
    if (location.pathname.includes('payments')) return 'Payments'
    if (location.pathname.includes('reports')) return 'Payment Reports'
    if (location.pathname.includes('services')) return 'Services'
    if (location.pathname.includes('projects/new')) return 'Create project'
    if (location.pathname.includes('projects')) return 'Projects'
    if (location.pathname.includes('clients')) return 'Clients'
    if (location.pathname.includes('account')) return 'Profile'
    return 'Dashboard'
  })()
  function goNav(item) {
    navigate(item.path)
    setMobileOpen(false)
  }
  return <div className="app-shell">
    {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><div className="brand-symbol"><img src="/scaalable-logo.png" alt="Scaalable" style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'contain' }}/></div><div><b>SCAALABLE</b><span>CLIENT PORTAL</span></div><button className="sidebar-close icon-button" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
      <div className="workspace-switch"><div className="workspace-logo"><Building2 size={16}/></div><div><b>{isAdmin ? 'Admin workspace' : user?.companyName || 'Client workspace'}</b><small>{isAdmin ? 'Administrator' : 'Client account'}</small></div><ChevronDown size={14}/></div>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="sidebar-nav">{nav.map((item, index) => <SidebarLink key={`${item.label}-${index}`} item={item} active={item.label === 'Documents' ? location.pathname.includes('/documents') : item.label === 'Payments' ? location.pathname.includes('/payments') : location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path + '/') && !['Documents','Payments'].includes(item.label))} onClick={() => goNav(item)}/>)}</nav>
      <div className="sidebar-spacer"/>
      <div className="sidebar-profile"><div className="user-avatar">{initials(user?.companyName || user?.email)}</div><div className="sidebar-profile-copy"><b>{user?.companyName || (isAdmin ? 'Administrator' : 'Client')}</b><span>{user?.email}</span></div><button className="icon-button" title="Sign out" onClick={() => { logout(); navigate('/login') }}><LogOut size={17}/></button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <b>{title}</b></div><div className="topbar-actions"><span className="system-status"><i/> System online</span><button className="icon-button notification-button" aria-label="Notifications"><Bell size={18}/><i/></button><button className="top-user" onClick={() => navigate('/account')}><span className="top-user-avatar">{initials(user?.companyName || user?.email)}</span><span>{user?.companyName || (isAdmin ? 'Admin' : 'Client')}</span><ChevronDown size={13}/></button></div></header>
      <div className="page-content"><Outlet /></div>
      <footer className="app-footer"><span>© 2026 Scaalable</span><span><i/> All systems operational</span></footer>
    </main>
  </div>
}
