import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="app-loading">Loading…</div>
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  const isAdminPath = location.pathname.startsWith('/admin')
  if (isAdminPath && user.role !== 'ADMIN') return <Navigate to="/dashboard" replace />
  if (!isAdminPath && user.role === 'ADMIN' && location.pathname !== '/account') return <Navigate to="/admin/dashboard" replace />
  return <Outlet />
}
