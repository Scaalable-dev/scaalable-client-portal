import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import ProtectedRoute from './components/routing/ProtectedRoute'
import AppLayout from './components/layout/AppLayout'
import AuthLayout from './components/layout/AuthLayout'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import ClientDashboardPage from './pages/client/ClientDashboardPage'
import ServicesPage from './pages/services/ServicesPage'
import CreateProjectPage from './pages/projects/CreateProjectPage'
import ProjectsPage from './pages/projects/ProjectsPage'
import ProjectDetailsPage from './pages/projects/ProjectDetailsPage'
import DocumentsPage from './pages/documents/DocumentsPage'
import PaymentsPage from './pages/payments/PaymentsPage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import ClientsPage from './pages/admin/ClientsPage'
import AdminServicesPage from './pages/admin/AdminServicesPage'
import AdminProjectsPage from './pages/admin/AdminProjectsPage'
import AdminProjectDetailsPage from './pages/admin/AdminProjectDetailsPage'
import AdminPaymentReportsPage from './pages/admin/AdminPaymentReportsPage'
import SupportTicketsPage from './pages/support/SupportTicketsPage'
import AdminSupportTicketsPage from './pages/admin/AdminSupportTicketsPage'
import AccountPage from './pages/account/AccountPage'
import NotFoundPage from './pages/NotFoundPage'

function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <div className="app-loading">Loading Scaalable Portal…</div>
  return <Navigate to={user ? (user.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard') : '/login'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      <Route path="/" element={<HomeRedirect />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<ClientDashboardPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/projects/new" element={<CreateProjectPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectId/*" element={<ProjectDetailsPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/support" element={<SupportTicketsPage />} />
          <Route path="/account" element={<AccountPage />} />

          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/clients" element={<ClientsPage />} />
          <Route path="/admin/services" element={<AdminServicesPage />} />
          <Route path="/admin/projects" element={<AdminProjectsPage />} />
          <Route path="/admin/projects/:projectId" element={<AdminProjectDetailsPage />} />
          <Route path="/admin/reports" element={<AdminPaymentReportsPage />} />
          <Route path="/admin/support" element={<AdminSupportTicketsPage />} />
          <Route path="/admin/projects/:projectId/documents" element={<DocumentsPage admin />} />
          <Route path="/admin/projects/:projectId/payments" element={<PaymentsPage admin />} />
          <Route path="/admin/documents" element={<DocumentsPage admin />} />
          <Route path="/admin/payments" element={<PaymentsPage admin />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
