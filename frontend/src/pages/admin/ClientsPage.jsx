import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  CreditCard,
  Eye,
  FolderKanban,
  Mail,
  MapPin,
  Phone,
  Receipt,
  Search,
  UserPlus,
  Users,
  X
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import StatusBadge from '../../components/ui/StatusBadge'
import ProjectProgressBar from '../../components/ui/ProjectProgressBar'
import { formatDate, initials, money } from '../../utils/formatters'
import { validateRegisterForm } from '../../utils/validators'

export default function ClientsPage() {
  const [clients, setClients] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedClient, setSelectedClient] = useState(null)
  const [clientSummary, setClientSummary] = useState({
    loading: false,
    error: '',
    projects: [],
    payments: [],
    totalBudget: 0,
    totalPaid: 0,
    totalPending: 0,
    totalMaintenanceDue: 0,
    activeProjects: 0,
    completedProjects: 0
  })

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createForm, setCreateForm] = useState({
    companyName: '',
    email: '',
    phone: '',
    city: '',
    companyAddress: '',
    password: ''
  })
  const [createErrors, setCreateErrors] = useState({})
  const [createApiError, setCreateApiError] = useState('')
  const [creating, setCreating] = useState(false)
  const [createdCredentials, setCreatedCredentials] = useState(null)
  const [copiedCreds, setCopiedCreds] = useState(false)
  const toast = useToast()

  const dialogRef = useRef(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const d = await api.get('/admin/clients')
      const list = Array.isArray(d) ? d : []
      setClients(list)

      // If a clientId was provided in searchParams, select that client
      const urlClientId = searchParams.get('clientId')
      if (urlClientId) {
        const found = list.find(c => String(c.clientId) === String(urlClientId))
        if (found) setSelectedClient(found)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Sync modal dialog with selectedClient state
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    try {
      if (selectedClient) {
        if (!dialog.open && typeof dialog.showModal === 'function') {
          dialog.showModal()
        }
      } else if (dialog.open && typeof dialog.close === 'function') {
        dialog.close()
      }
    } catch {
      // Prevent modal state errors from crashing the page
    }
  }, [selectedClient])

  // Load client summary (projects + all payments) whenever selectedClient changes
  useEffect(() => {
    if (!selectedClient) return
    let isCurrent = true

    setClientSummary(prev => ({
      ...prev,
      loading: true,
      error: '',
      projects: [],
      payments: []
    }))

    async function fetchClientDetails() {
      try {
        // 1. Fetch all projects for this client
        const projs = await api.get(`/admin/projects?clientId=${selectedClient.clientId}`).catch(() => [])
        const projectList = Array.isArray(projs) ? projs : []

        // 2. Fetch payment summaries for all client projects in parallel
        const paymentSummaries = await Promise.all(
          projectList.map(p =>
            api.get(`/projects/${p.projectId}/payments`)
              .then(res => ({
                projectId: p.projectId,
                projectName: p.projectName,
                paidAmount: Number(res?.paidAmount ?? 0),
                remainingAmount: Number(res?.remainingAmount ?? 0),
                payments: (res?.payments || []).map(pay => ({
                  ...pay,
                  projectName: p.projectName
                }))
              }))
              .catch(() => ({
                projectId: p.projectId,
                projectName: p.projectName,
                paidAmount: 0,
                remainingAmount: Number(p.totalAmount ?? 0),
                payments: []
              }))
          )
        )

        if (!isCurrent) return

        let totalBudget = 0
        let totalPaid = 0
        let totalPending = 0
        let totalMaintenanceDue = 0
        const allPayments = []

        projectList.forEach(p => {
          totalBudget += Number(p.totalAmount || 0)
          totalPaid += Number(p.paidAmount || 0)
          totalPending += Number(p.remainingAmount ?? Math.max(0, Number(p.totalAmount || 0) - Number(p.paidAmount || 0)))
          totalMaintenanceDue += Number(p.totalMaintenanceDue || 0)
        })

        paymentSummaries.forEach(ps => {
          if (Array.isArray(ps.payments)) {
            allPayments.push(...ps.payments)
          }
        })

        // Sort payments by date descending (most recent first)
        allPayments.sort((a, b) => {
          const tA = new Date(a.paymentDate || a.createdAt || 0).getTime()
          const tB = new Date(b.paymentDate || b.createdAt || 0).getTime()
          return tB - tA
        })

        const activeProjects = projectList.filter(p => p.projectStatus === 'IN_PROGRESS').length
        const completedProjects = projectList.filter(p => p.projectStatus === 'COMPLETED').length

        setClientSummary({
          loading: false,
          error: '',
          projects: projectList,
          payments: allPayments,
          totalBudget,
          totalPaid,
          totalPending,
          totalMaintenanceDue,
          activeProjects,
          completedProjects
        })
      } catch (err) {
        if (!isCurrent) return
        setClientSummary(prev => ({
          ...prev,
          loading: false,
          error: err.message || 'Failed to load client details.'
        }))
      }
    }

    fetchClientDetails()

    return () => {
      isCurrent = false
    }
  }, [selectedClient])

  function handleOpenClient(client) {
    setSelectedClient(client)
    const newParams = new URLSearchParams(searchParams)
    newParams.set('clientId', client.clientId)
    setSearchParams(newParams, { replace: true })
  }

  function handleCloseDialog() {
    setSelectedClient(null)
    const newParams = new URLSearchParams(searchParams)
    newParams.delete('clientId')
    setSearchParams(newParams, { replace: true })
  }

  const filtered = clients.filter(c =>
    `${c.companyName || ''} ${c.email || ''} ${c.phone || ''} ${c.city || ''} ${c.companyAddress || ''}`
      .toLowerCase()
      .includes(query.toLowerCase())
  )

  const recentPayments = clientSummary.payments.slice(0, 5)

  async function handleCreateClient(e) {
    e.preventDefault()
    const payload = {
      companyName: createForm.companyName.trim(),
      email: createForm.email.trim().toLowerCase(),
      phone: createForm.phone.trim(),
      city: createForm.city.trim(),
      companyAddress: createForm.companyAddress.trim(),
      password: createForm.password
    }
    const errs = validateRegisterForm(payload, { passwordOptional: true })
    setCreateErrors(errs)
    setCreateApiError('')
    if (Object.keys(errs).length > 0) return

    setCreating(true)
    try {
      const res = await api.post('/admin/clients', payload)
      setShowCreateModal(false)
      setCreateForm({ companyName: '', email: '', phone: '', city: '', companyAddress: '', password: '' })
      setCreateErrors({})
      setCreatedCredentials({
        companyName: res?.client?.companyName || payload.companyName,
        email: res?.client?.email || payload.email,
        temporaryPassword: res?.temporaryPassword || payload.password,
        loginUrl: `${window.location.origin}/login`
      })
      setCopiedCreds(false)
      toast('Client account registered successfully.')
      await load()
    } catch (err) {
      setCreateApiError(err.message || 'Could not register client.')
      if (err.fieldErrors && typeof err.fieldErrors === 'object') {
        setCreateErrors(prev => ({ ...prev, ...err.fieldErrors }))
      }
    } finally {
      setCreating(false)
    }
  }

  async function copyCredentialsText() {
    if (!createdCredentials) return
    const text = [
      `Welcome to Scaalable Client Portal (${createdCredentials.companyName})`,
      `Portal URL: ${createdCredentials.loginUrl}`,
      `Login Email: ${createdCredentials.email}`,
      `Temporary Password: ${createdCredentials.temporaryPassword}`
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopiedCreds(true)
      toast('Login details copied to clipboard.')
    } catch {
      toast('Copy failed — please select and copy the credentials manually.')
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="CLIENT DIRECTORY"
        title="Manage Clients"
        subtitle="Register new client accounts, share onboarding credentials, and review client projects and billing."
        actions={
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setCreateErrors({})
              setCreateApiError('')
              setShowCreateModal(true)
            }}
          >
            <UserPlus size={16} /> Register Client
          </button>
        }
      />

      {createdCredentials && (
        <section
          className="surface-card"
          style={{
            background: '#f0fdf4',
            border: '1.5px solid #86efac',
            padding: '18px 20px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <b style={{ color: '#15803d', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={18} /> Client Registered — Onboarding Credentials Ready
              </b>
              <p style={{ margin: '4px 0 10px', fontSize: '12.5px', color: '#166534' }}>
                Share these login details with <b>{createdCredentials.companyName}</b> (automated email sending will attach here when SMTP is enabled):
              </p>
              <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', fontSize: '13px', color: '#0f172a' }}>
                <span>Portal: <code>{createdCredentials.loginUrl}</code></span>
                <span>Email: <code>{createdCredentials.email}</code></span>
                <span>Password: <code>{createdCredentials.temporaryPassword}</code></span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button type="button" className="button button-primary button-small" onClick={copyCredentialsText}>
                {copiedCreds ? <Check size={14} /> : <Copy size={14} />}
                {copiedCreds ? 'Copied' : 'Copy Details'}
              </button>
              <button
                type="button"
                className="button button-outline button-small"
                onClick={() => setCreatedCredentials(null)}
              >
                Dismiss
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="toolbar-row">
        <label className="search-input">
          <Search size={17} />
          <input
            placeholder="Search by company, email, phone, city…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </label>
        <span className="muted-count">{filtered.length} client{filtered.length === 1 ? '' : 's'}</span>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingState label="Loading client directory…" />
      ) : filtered.length ? (
        <section className="surface-card table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>COMPANY NAME</th>
                  <th>CONTACT INFO</th>
                  <th>LOCATION</th>
                  <th>PROJECTS</th>
                  <th>REGISTERED ON</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr
                    key={c.clientId}
                    className="clickable-row"
                    onClick={() => handleOpenClient(c)}
                    title="Click to view client summary"
                  >
                    <td>
                      <b className="table-primary">{c.companyName}</b>
                      {c.companyAddress && (
                        <small style={{ display: 'block', color: '#8b9daf', fontSize: '11.5px', marginTop: '2px' }}>
                          {c.companyAddress}
                        </small>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <Mail size={13} style={{ color: '#0082f9' }} /> {c.email}
                        </span>
                        {c.phone && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#64748b' }}>
                            <Phone size={13} /> {c.phone}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        {c.city ? <><MapPin size={13} style={{ color: '#16a34a' }} /> {c.city}</> : '—'}
                      </span>
                    </td>
                    <td>
                      <span className="status-badge tone-progress">
                        {c.projectCount ?? 0} project{(c.projectCount ?? 0) === 1 ? '' : 's'}
                      </span>
                    </td>
                    <td>{formatDate(c.registeredAt)}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          className="table-action"
                          style={{
                            background: 'var(--blue)',
                            color: '#fff',
                            borderColor: 'transparent'
                          }}
                          onClick={e => {
                            e.stopPropagation()
                            handleOpenClient(c)
                          }}
                          title="View client summary"
                        >
                          <Eye size={12} style={{ marginRight: '4px' }} /> Summary
                        </button>
                        <Link
                          className="table-action"
                          to={`/admin/projects?clientId=${c.clientId}&clientName=${encodeURIComponent(c.companyName)}`}
                          onClick={e => e.stopPropagation()}
                          title="View all projects for this client"
                        >
                          Projects <ArrowUpRight size={12} style={{ marginLeft: '2px' }} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <EmptyState
          icon={Users}
          title="No clients found"
          description={query ? 'No clients match your search criteria. Try a different term.' : 'Client accounts will appear here after registration.'}
        />
      )}

      {/* ── Client Details & Summary Dialog ── */}
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="client-summary-title"
        className="client-summary-dialog"
        onClose={handleCloseDialog}
        onCancel={e => {
          e.preventDefault()
          handleCloseDialog()
        }}
        onClick={e => {
          // Fallback light-dismiss for browsers without native closedby support
          if (e.target === dialogRef.current) {
            const rect = dialogRef.current.getBoundingClientRect()
            const isInside =
              rect.top <= e.clientY &&
              e.clientY <= rect.top + rect.height &&
              rect.left <= e.clientX &&
              e.clientX <= rect.left + rect.width
            if (!isInside) {
              handleCloseDialog()
            }
          }
        }}
      >
        {selectedClient && (
          <>
            {/* Modal Header */}
            <div className="client-modal-header">
              <div className="client-modal-brand">
                <div className="client-modal-avatar">
                  {initials(selectedClient.companyName || selectedClient.email)}
                </div>
                <div className="client-modal-title">
                  <h2 id="client-summary-title">{selectedClient.companyName}</h2>
                  <p>
                    Client ID #{String(selectedClient.clientId).padStart(4, '0')} · Registered on {formatDate(selectedClient.registeredAt)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="client-modal-close"
                onClick={handleCloseDialog}
                aria-label="Close client summary"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="client-modal-body">
              {/* Contact Information Strip */}
              <div className="client-info-strip">
                <div className="client-info-item">
                  <Mail size={15} />
                  <div>
                    <span>Email Address</span>
                    <a href={`mailto:${selectedClient.email}`} title={selectedClient.email}>
                      {selectedClient.email}
                    </a>
                  </div>
                </div>
                <div className="client-info-item">
                  <Phone size={15} />
                  <div>
                    <span>Phone</span>
                    <b>{selectedClient.phone || '—'}</b>
                  </div>
                </div>
                <div className="client-info-item">
                  <MapPin size={15} />
                  <div>
                    <span>City</span>
                    <b>{selectedClient.city || '—'}</b>
                  </div>
                </div>
                <div className="client-info-item">
                  <Building2 size={15} />
                  <div>
                    <span>Company Address</span>
                    <b title={selectedClient.companyAddress || '—'}>
                      {selectedClient.companyAddress || '—'}
                    </b>
                  </div>
                </div>
              </div>

              {/* Financial & Projects Metric Cards */}
              <div className="client-summary-stats">
                <div className="client-summary-stat">
                  <span>Total Projects</span>
                  <b className="text-blue">{clientSummary.projects.length}</b>
                  <small>
                    {clientSummary.activeProjects} Active · {clientSummary.completedProjects} Completed
                  </small>
                </div>
                <div className="client-summary-stat">
                  <span>Total Payments (Paid)</span>
                  <b className="text-green">{money(clientSummary.totalPaid)}</b>
                  <small>{clientSummary.payments.filter(p => p.paymentStatus === 'SUCCESS').length} Successful transactions</small>
                </div>
                <div className="client-summary-stat">
                  <span>Total Billed / Value</span>
                  <b>{money(clientSummary.totalBudget)}</b>
                  <small>Across {clientSummary.projects.length} project{clientSummary.projects.length === 1 ? '' : 's'}</small>
                </div>
                <div className="client-summary-stat">
                  <span>Pending Project Due</span>
                  <b className={clientSummary.totalPending > 0 ? 'text-amber' : ''}>
                    {money(clientSummary.totalPending)}
                  </b>
                  <small>
                    {clientSummary.totalMaintenanceDue > 0
                      ? `+ ${money(clientSummary.totalMaintenanceDue)} maintenance due`
                      : 'Outstanding project balance'}
                  </small>
                </div>
              </div>

              {clientSummary.error && (
                <div className="inline-error">{clientSummary.error}</div>
              )}

              {/* Recent 4-5 Payments */}
              <div className="client-modal-section">
                <div className="client-modal-section-header">
                  <h3>
                    <CreditCard size={15} /> Recent Payments
                  </h3>
                  <span>
                    {clientSummary.payments.length ? `Showing latest ${recentPayments.length} of ${clientSummary.payments.length}` : '0 records'}
                  </span>
                </div>

                {clientSummary.loading ? (
                  <LoadingState label="Loading payment history…" />
                ) : recentPayments.length ? (
                  <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>DATE</th>
                          <th>PROJECT</th>
                          <th>AMOUNT</th>
                          <th>METHOD</th>
                          <th>STATUS</th>
                          <th>TRANSACTION ID</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentPayments.map((p, idx) => (
                          <tr key={p.paymentId || idx}>
                            <td>{formatDate(p.paymentDate || p.createdAt)}</td>
                            <td>
                              <b className="table-primary">{p.projectName || `Project #${p.projectId}`}</b>
                            </td>
                            <td>
                              <b>{money(p.amount)}</b>
                            </td>
                            <td>{p.paymentMethod || '—'}</td>
                            <td>
                              <StatusBadge status={p.paymentStatus} />
                            </td>
                            <td>
                              <small style={{ color: '#64748b', fontFamily: 'monospace' }}>
                                {p.transactionId || '—'}
                              </small>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="notice-strip">
                    <Receipt size={16} /> No payments recorded yet for this client.
                  </div>
                )}
              </div>

              {/* Client Projects Overview */}
              <div className="client-modal-section">
                <div className="client-modal-section-header">
                  <h3>
                    <FolderKanban size={15} /> Client Projects ({clientSummary.projects.length})
                  </h3>
                  <span>All registered projects</span>
                </div>

                {clientSummary.loading ? (
                  <LoadingState label="Loading client projects…" />
                ) : clientSummary.projects.length ? (
                  <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>PROJECT NAME</th>
                          <th>SERVICE</th>
                          <th>PROGRESS & STATUS</th>
                          <th>BUDGET</th>
                          <th>ACTION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientSummary.projects.map(p => (
                          <tr key={p.projectId}>
                            <td>
                              <b className="table-primary">{p.projectName}</b>
                              <small style={{ display: 'block', color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>
                                PRJ-{String(p.projectId).padStart(4, '0')}
                              </small>
                            </td>
                            <td>{p.serviceName || '—'}</td>
                            <td>
                              <ProjectProgressBar
                                compact
                                percentage={p.progressPercentage}
                                status={p.projectStatus}
                                deadline={p.estimatedDeadline}
                                completedDetails={p.completedDetails}
                                projectName={p.projectName}
                                projectId={p.projectId}
                              />
                            </td>
                            <td>{money(p.totalAmount)}</td>
                            <td>
                              <Link
                                to={`/admin/projects/${p.projectId}`}
                                className="table-action"
                                onClick={handleCloseDialog}
                              >
                                Manage <ArrowUpRight size={12} style={{ marginLeft: '2px' }} />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="notice-strip">
                    <FolderKanban size={16} /> No projects created yet for this client.
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="client-modal-footer">
              <Link
                to={`/admin/projects?clientId=${selectedClient.clientId}&clientName=${encodeURIComponent(selectedClient.companyName)}`}
                className="button button-primary"
                onClick={handleCloseDialog}
              >
                View All Client Projects ({clientSummary.projects.length}) <ArrowUpRight size={13} />
              </Link>
              <button
                type="button"
                className="button button-outline"
                onClick={handleCloseDialog}
              >
                Close
              </button>
            </div>
          </>
        )}
      </dialog>

      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Register new client"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'grid',
            placeItems: 'center',
            padding: '16px',
            zIndex: 1000
          }}
        >
          <section className="surface-card" style={{ width: '100%', maxWidth: '560px', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px' }}>Register New Client</h2>
                <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                  Create a client account and generate login credentials to share with them.
                </p>
              </div>
              <button
                type="button"
                className="client-modal-close"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close register client dialog"
              >
                <X size={16} />
              </button>
            </div>

            {createApiError && <div className="inline-error" role="alert" style={{ marginBottom: '12px' }}>{createApiError}</div>}

            <form onSubmit={handleCreateClient} style={{ display: 'grid', gap: '12px' }} noValidate>
              <div className="form-two">
                <label className="form-field">
                  <span>Company Name *</span>
                  <input
                    value={createForm.companyName}
                    onChange={e => setCreateForm({ ...createForm, companyName: e.target.value })}
                    placeholder="e.g. Acme Tech Pvt Ltd"
                  />
                  {createErrors.companyName && <small style={{ color: '#dc2626' }}>{createErrors.companyName}</small>}
                </label>

                <label className="form-field">
                  <span>City *</span>
                  <input
                    value={createForm.city}
                    onChange={e => setCreateForm({ ...createForm, city: e.target.value })}
                    placeholder="e.g. Mumbai"
                  />
                  {createErrors.city && <small style={{ color: '#dc2626' }}>{createErrors.city}</small>}
                </label>
              </div>

              <div className="form-two">
                <label className="form-field">
                  <span>Client Email *</span>
                  <input
                    type="email"
                    value={createForm.email}
                    onChange={e => setCreateForm({ ...createForm, email: e.target.value })}
                    placeholder="client@company.com"
                  />
                  {createErrors.email && <small style={{ color: '#dc2626' }}>{createErrors.email}</small>}
                </label>

                <label className="form-field">
                  <span>Phone (10–15 digits) *</span>
                  <input
                    value={createForm.phone}
                    onChange={e => setCreateForm({ ...createForm, phone: e.target.value.replace(/\D/g, '') })}
                    placeholder="9876543210"
                  />
                  {createErrors.phone && <small style={{ color: '#dc2626' }}>{createErrors.phone}</small>}
                </label>
              </div>

              <label className="form-field">
                <span>Company Address *</span>
                <input
                  value={createForm.companyAddress}
                  onChange={e => setCreateForm({ ...createForm, companyAddress: e.target.value })}
                  placeholder="Business address"
                />
                {createErrors.companyAddress && <small style={{ color: '#dc2626' }}>{createErrors.companyAddress}</small>}
              </label>

              <label className="form-field">
                <span>Temporary Password (optional — leave blank to auto-generate)</span>
                <input
                  type="text"
                  value={createForm.password}
                  onChange={e => setCreateForm({ ...createForm, password: e.target.value })}
                  placeholder="Auto-generated strong password if empty"
                />
                {createErrors.password && <small style={{ color: '#dc2626' }}>{createErrors.password}</small>}
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" className="button button-outline" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={creating}>
                  <UserPlus size={15} /> {creating ? 'Creating…' : 'Create Client Account'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
