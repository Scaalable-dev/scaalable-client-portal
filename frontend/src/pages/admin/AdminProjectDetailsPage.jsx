import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  FileText,
  FolderKanban,
  Mail,
  MapPin,
  MessageSquare,
  MessageSquarePlus,
  Milestone,
  Phone,
  Plus,
  Rocket,
  Save,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import ProjectProgressBar from '../../components/ui/ProjectProgressBar'
import { formatDate, formatMonth, money } from '../../utils/formatters'
import { isValidCurrencyAmount, isValidEmail, isValidOptionalPhone } from '../../utils/validators'

export default function AdminProjectDetailsPage() {
  const { projectId } = useParams()
  const [project, setProject] = useState(null)
  const [status, setStatus] = useState('PENDING')
  const [amount, setAmount] = useState('')
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false)
  const [monthlyMaintenanceFee, setMonthlyMaintenanceFee] = useState('')
  const [maintenanceStartMonth, setMaintenanceStartMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [progressPercentage, setProgressPercentage] = useState(0)
  const [estimatedDeadline, setEstimatedDeadline] = useState('')
  const [completedDetails, setCompletedDetails] = useState('')

  // New Project Management Fields
  const [scopeSummary, setScopeSummary] = useState('')
  const [startDate, setStartDate] = useState('')
  const [targetLaunchDate, setTargetLaunchDate] = useState('')
  const [pmName, setPmName] = useState('')
  const [pmEmail, setPmEmail] = useState('')
  const [pmPhone, setPmPhone] = useState('')
  const [pmRole, setPmRole] = useState('')

  // Milestones & Change Requests
  const [milestones, setMilestones] = useState([])
  const [changeRequests, setChangeRequests] = useState([])
  const [showAddMilestone, setShowAddMilestone] = useState(false)
  const [newMilestone, setNewMilestone] = useState({ title: '', description: '', status: 'PENDING', targetDate: '' })

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [d, ms, crs] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get(`/projects/${projectId}/milestones`),
        api.get(`/projects/${projectId}/change-requests`)
      ])
      setProject(d)
      setStatus(d.projectStatus || 'PENDING')
      setAmount(d.totalAmount ?? '')
      setMaintenanceEnabled(Boolean(d.maintenanceEnabled))
      setMonthlyMaintenanceFee(d.monthlyMaintenanceFee != null && Number(d.monthlyMaintenanceFee) > 0 ? String(d.monthlyMaintenanceFee) : '')
      setMaintenanceStartMonth(d.maintenanceStartMonth || new Date().toISOString().slice(0, 7))
      setProgressPercentage(Number(d.progressPercentage ?? 0))
      setEstimatedDeadline(d.estimatedDeadline || '')
      setCompletedDetails(d.completedDetails || '')

      setScopeSummary(d.scopeSummary || '')
      setStartDate(d.startDate || '')
      setTargetLaunchDate(d.targetLaunchDate || '')
      setPmName(d.projectManagerName || 'Scaalable Delivery Lead')
      setPmEmail(d.projectManagerEmail || 'delivery@scaalable.com')
      setPmPhone(d.projectManagerPhone || '+91 98765 43210')
      setPmRole(d.projectManagerRole || 'Technical Project Manager')

      setMilestones(Array.isArray(ms) ? ms : [])
      setChangeRequests(Array.isArray(crs) ? crs : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [projectId])

  function handleSliderChange(val) {
    const num = Math.max(0, Math.min(100, Number(val)))
    setProgressPercentage(num)
    if (num === 100) {
      setStatus('COMPLETED')
    } else if (num > 0 && status === 'PENDING') {
      setStatus('IN_PROGRESS')
    } else if (num === 0 && status === 'COMPLETED') {
      setStatus('IN_PROGRESS')
    }
  }

  function handleStatusChange(newStatus) {
    setStatus(newStatus)
    if (newStatus === 'COMPLETED' && progressPercentage < 100) {
      setProgressPercentage(100)
    } else if (newStatus === 'PENDING' && progressPercentage > 0) {
      setProgressPercentage(0)
    } else if (newStatus === 'IN_PROGRESS' && progressPercentage === 0) {
      setProgressPercentage(25)
    }
  }

  async function saveProjectManagementDetails() {
    if (startDate && targetLaunchDate && targetLaunchDate < startDate) {
      const msg = 'Target launch date cannot be earlier than the project start date.'
      setError(msg)
      toast(msg)
      return
    }
    if (startDate && estimatedDeadline && estimatedDeadline < startDate) {
      const msg = 'Estimated deadline cannot be earlier than the project start date.'
      setError(msg)
      toast(msg)
      return
    }
    const trimmedPmEmail = pmEmail.trim()
    const trimmedPmPhone = pmPhone.trim()
    if (pmName.trim().length > 100 || pmRole.trim().length > 100) {
      const msg = 'Project Manager name and role must be 100 characters or fewer.'
      setError(msg)
      toast(msg)
      return
    }
    if (trimmedPmEmail && (trimmedPmEmail.length > 100 || !isValidEmail(trimmedPmEmail))) {
      const msg = 'Enter a valid Project Manager email address.'
      setError(msg)
      toast(msg)
      return
    }
    if (trimmedPmPhone && (trimmedPmPhone.length > 20 || !isValidOptionalPhone(trimmedPmPhone))) {
      const msg = 'Enter a valid Project Manager phone number.'
      setError(msg)
      toast(msg)
      return
    }
    setBusy(true)
    setError('')
    try {
      await api.patch(`/admin/projects/${projectId}/status`, {
        projectStatus: status,
        progressPercentage: Number(progressPercentage),
        estimatedDeadline: estimatedDeadline ? estimatedDeadline : null,
        completedDetails: completedDetails.trim(),
        scopeSummary: scopeSummary.trim(),
        startDate: startDate ? startDate : null,
        targetLaunchDate: targetLaunchDate ? targetLaunchDate : null,
        projectManagerName: pmName.trim(),
        projectManagerEmail: pmEmail.trim(),
        projectManagerPhone: pmPhone.trim(),
        projectManagerRole: pmRole.trim()
      })
      toast('Project timeline, PM assignment, and scope updated.')
      await load()
    } catch (e) {
      setError(e.message)
      toast('Failed to update project details: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  async function saveAmount() {
    if (!isValidCurrencyAmount(amount, { min: 0, max: 100000000 })) {
      const msg = 'Please enter a valid budget between ₹0 and ₹10,00,00,000 (up to 2 decimals).'
      setError(msg)
      toast(msg)
      return
    }
    setBusy(true)
    setError('')
    try {
      await api.patch(`/admin/projects/${projectId}/amount`, { totalAmount: Number(amount) })
      toast('Project budget updated successfully.')
      await load()
    } catch (e) {
      setError(e.message)
      toast('Failed to update budget: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  async function saveMaintenanceSettings() {
    const feeValue = maintenanceEnabled ? monthlyMaintenanceFee : (monthlyMaintenanceFee || '0')
    if (maintenanceEnabled && !isValidCurrencyAmount(feeValue, { min: 1, max: 10000000 })) {
      const msg = 'Enter a valid monthly maintenance fee between ₹1 and ₹1,00,00,000.'
      setError(msg)
      toast(msg)
      return
    }
    if (!maintenanceEnabled && feeValue !== '' && !isValidCurrencyAmount(feeValue, { min: 0, max: 10000000 })) {
      const msg = 'Enter a valid non-negative maintenance fee.'
      setError(msg)
      toast(msg)
      return
    }
    setBusy(true)
    setError('')
    try {
      await api.patch(`/admin/projects/${projectId}/maintenance`, {
        maintenanceEnabled,
        monthlyMaintenanceFee: Number(feeValue || 0),
        maintenanceStartMonth: maintenanceStartMonth || ''
      })
      toast(maintenanceEnabled ? 'Monthly maintenance fee updated.' : 'Monthly maintenance billing disabled.')
      await load()
    } catch (e) {
      setError(e.message)
      toast('Failed to update maintenance settings: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  // Milestone Actions
  async function updateMilestoneStatus(milestoneId, newStatus) {
    try {
      const target = milestones.find((m) => m.milestoneId === milestoneId)
      if (!target) return
      await api.put(`/admin/projects/${projectId}/milestones/${milestoneId}`, {
        title: target.title,
        description: target.description,
        status: newStatus,
        targetDate: target.targetDate,
        orderIndex: target.orderIndex
      })
      toast(`Milestone status updated to ${newStatus}.`)
      await load()
    } catch (e) {
      toast('Failed to update milestone: ' + e.message)
    }
  }

  async function handleAddMilestone(e) {
    e.preventDefault()
    const trimmedTitle = newMilestone.title.trim()
    if (trimmedTitle.length < 2 || trimmedTitle.length > 150) {
      toast('Milestone title must be between 2 and 150 characters.')
      return
    }
    try {
      await api.post(`/admin/projects/${projectId}/milestones`, {
        title: trimmedTitle,
        description: newMilestone.description.trim(),
        status: newMilestone.status,
        targetDate: newMilestone.targetDate || null
      })
      toast('New milestone created.')
      setNewMilestone({ title: '', description: '', status: 'PENDING', targetDate: '' })
      setShowAddMilestone(false)
      await load()
    } catch (e) {
      toast('Failed to create milestone: ' + e.message)
    }
  }

  async function handleDeleteMilestone(milestoneId) {
    if (!confirm('Are you sure you want to delete this milestone?')) return
    try {
      await api.delete(`/admin/projects/${projectId}/milestones/${milestoneId}`)
      toast('Milestone deleted.')
      await load()
    } catch (e) {
      toast('Failed to delete milestone: ' + e.message)
    }
  }

  // Change Request Actions
  async function updateChangeRequest(crId, newStatus, remarks) {
    try {
      await api.patch(`/admin/projects/${projectId}/change-requests/${crId}`, {
        status: newStatus,
        adminRemarks: remarks
      })
      toast('Change request updated with remarks.')
      await load()
    } catch (e) {
      toast('Failed to update change request: ' + e.message)
    }
  }

  async function deleteChangeRequest(crId) {
    if (!window.confirm('Delete this change request?')) return
    try {
      await api.delete(`/admin/projects/${projectId}/change-requests/${crId}`)
      toast('Change request deleted.')
      await load()
    } catch (e) {
      toast('Failed to delete change request: ' + e.message)
    }
  }

  if (loading) return <LoadingState label="Loading project details…" />
  if (error && !project) return <ErrorState message={error} onRetry={load} />
  if (!project) return null

  return (
    <div className="page-stack">
      <Link to="/admin/projects" className="back-link">
        <ArrowLeft size={15} /> Back to Projects
      </Link>

      <div className="project-title-row">
        <div>
          <div className="section-eyebrow">
            <i /> PRJ-{String(project.projectId).padStart(4, '0')}
          </div>
          <h1>{project.projectName}</h1>
          <p>{project.companyName || project.clientName || 'Client'} · {project.serviceName || 'Service'}</p>
        </div>
        <StatusBadge status={project.projectStatus} />
      </div>

      {error && <div className="inline-error">{error}</div>}

      {/* Progress & Estimated Deadline Card */}
      <ProjectProgressBar
        percentage={project.progressPercentage}
        status={project.projectStatus}
        deadline={project.targetLaunchDate || project.estimatedDeadline}
        completedDetails={project.completedDetails}
        showDetails={true}
        projectName={project.projectName}
        projectId={project.projectId}
      />

      <div className="project-summary-strip">
        <div>
          <span>Project Name</span>
          <b>{project.projectName}</b>
        </div>
        <div>
          <span>Client</span>
          <b>{project.companyName || project.clientName || '—'}</b>
        </div>
        <div>
          <span>Assigned PM</span>
          <b>{pmName}</b>
        </div>
        <div>
          <span>Agreed Budget</span>
          <b>{money(project.totalAmount)}</b>
          <small style={{ display: 'block', fontSize: '11px', color: '#16a34a' }}>
            {project.paidPercent ?? 0}% paid ({money(project.paidAmount ?? 0)})
          </small>
        </div>
        <div>
          <span>Monthly Maintenance</span>
          <b>
            {project.maintenanceEnabled
              ? `${money(project.monthlyMaintenanceFee)} / mo`
              : 'Not Active'}
          </b>
          {project.maintenanceEnabled && (
            <small style={{ display: 'block', fontSize: '11px', color: project.totalMaintenanceDue > 0 ? '#d97706' : '#16a34a' }}>
              {project.totalMaintenanceDue > 0
                ? `${money(project.totalMaintenanceDue)} due (${project.unpaidMaintenanceMonths?.length || 0} mo)`
                : `Paid (${project.currentBillingMonthLabel || 'This month'})`}
            </small>
          )}
        </div>
        <div>
          <span>Completion</span>
          <b style={{ color: project.progressPercentage === 100 ? '#16a34a' : 'var(--blue)' }}>
            {project.progressPercentage ?? 0}%
          </b>
        </div>
      </div>

      {/* ── Section 1: Milestones Management (Core Feature) ── */}
      <section className="surface-card">
        <div className="card-heading" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2>Project Milestones & Task Deliverables</h2>
            <p>Clients see these milestones live in the portal for end-to-end transparency and delivery tracking.</p>
          </div>
          <button
            className="button button-primary button-small"
            onClick={() => setShowAddMilestone((v) => !v)}
          >
            {showAddMilestone ? <X size={15} /> : <Plus size={15} />}
            {showAddMilestone ? 'Cancel' : 'Add Milestone'}
          </button>
        </div>

        {showAddMilestone && (
          <form
            onSubmit={handleAddMilestone}
            style={{
              padding: '16px',
              background: 'rgba(0,0,0,0.02)',
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-sm)',
              marginBottom: '16px'
            }}
          >
            <div className="form-two">
              <label className="form-field">
                <span>Milestone Title</span>
                <input
                  required
                  placeholder="e.g. 3. Payment Gateway & SMS Integration"
                  value={newMilestone.title}
                  onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })}
                />
              </label>

              <label className="form-field">
                <span>Initial Status</span>
                <select
                  value={newMilestone.status}
                  onChange={(e) => setNewMilestone({ ...newMilestone, status: e.target.value })}
                >
                  <option value="PENDING">Pending</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </label>
            </div>

            <div className="form-two">
              <label className="form-field">
                <span>Target Date</span>
                <input
                  type="date"
                  value={newMilestone.targetDate}
                  onChange={(e) => setNewMilestone({ ...newMilestone, targetDate: e.target.value })}
                />
              </label>

              <label className="form-field">
                <span>Description / Scope Deliverable</span>
                <input
                  placeholder="Details of deliverables in this milestone"
                  value={newMilestone.description}
                  onChange={(e) => setNewMilestone({ ...newMilestone, description: e.target.value })}
                />
              </label>
            </div>

            <button type="submit" className="button button-primary button-small" style={{ marginTop: '8px' }}>
              Save Milestone
            </button>
          </form>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>#</th>
                <th>MILESTONE TITLE & SCOPE</th>
                <th>TARGET DATE</th>
                <th>STATUS</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {milestones.map((m, idx) => (
                <tr key={m.milestoneId}>
                  <td><b>{m.orderIndex || idx + 1}</b></td>
                  <td>
                    <b className="table-primary">{m.title}</b>
                    {m.description && (
                      <small style={{ display: 'block', color: 'var(--muted)', marginTop: '2px' }}>
                        {m.description}
                      </small>
                    )}
                  </td>
                  <td>{m.targetDate ? formatDate(m.targetDate) : '—'}</td>
                  <td>
                    <select
                      value={m.status}
                      onChange={(e) => updateMilestoneStatus(m.milestoneId, e.target.value)}
                      style={{
                        padding: '4px 8px',
                        fontSize: '12px',
                        fontWeight: 600,
                        borderRadius: '4px',
                        border: '1px solid var(--line)',
                        background:
                          m.status === 'COMPLETED'
                            ? '#dcfce7'
                            : m.status === 'IN_PROGRESS'
                            ? '#dbeafe'
                            : '#f1f5f9',
                        color:
                          m.status === 'COMPLETED'
                            ? '#15803d'
                            : m.status === 'IN_PROGRESS'
                            ? '#1d4ed8'
                            : '#475569'
                      }}
                    >
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="icon-button"
                      title="Delete Milestone"
                      onClick={() => handleDeleteMilestone(m.milestoneId)}
                      style={{ color: '#ef4444' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Section 2: Client Change Requests & Feedback Review ── */}
      <section className="surface-card">
        <div className="card-heading">
          <div>
            <h2>Client Change Requests & Feedback ({changeRequests.length})</h2>
            <p>Review change requests raised by the client and supply official responses.</p>
          </div>
          <MessageSquarePlus size={18} style={{ color: '#0082f9' }} />
        </div>

        {changeRequests.length ? (
          <div style={{ display: 'grid', gap: '16px' }}>
            {changeRequests.map((cr) => (
              <div
                key={cr.id}
                style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--line)',
                  background: 'var(--surface)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                  <div>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        background: '#fef3c7',
                        color: '#b45309',
                        marginRight: '8px'
                      }}
                    >
                      {cr.priority}
                    </span>
                    <b style={{ fontSize: '15px' }}>{cr.title}</b>
                    <small style={{ display: 'block', color: '#64748b', marginTop: '3px' }}>
                      Submitted {formatDate(cr.createdAt)} by {cr.clientName || 'Client'}
                    </small>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <select
                      value={cr.status}
                      onChange={(e) => updateChangeRequest(cr.id, e.target.value, cr.adminRemarks || '')}
                      style={{
                        padding: '4px 10px',
                        fontSize: '12px',
                        fontWeight: 600,
                        borderRadius: '4px',
                        border: '1px solid var(--line)'
                      }}
                    >
                      <option value="SUBMITTED">Submitted</option>
                      <option value="IN_REVIEW">In Review</option>
                      <option value="APPROVED">Approved</option>
                      <option value="RESOLVED">Resolved</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                    <button
                      type="button"
                      className="icon-button"
                      title="Delete request"
                      onClick={() => deleteChangeRequest(cr.id)}
                      style={{ color: '#94a3b8' }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <p style={{ margin: '10px 0', fontSize: '13px', color: 'var(--text)', lineHeight: 1.5 }}>
                  {cr.description}
                </p>

                {/* Inline remarks editor */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '10px' }}>
                  <input
                    placeholder="Write PM response / remarks for the client to see..."
                    defaultValue={cr.adminRemarks || ''}
                    id={`remarks-${cr.id}`}
                    style={{ flex: 1, padding: '7px 10px', fontSize: '12.5px', borderRadius: '4px', border: '1px solid var(--line)' }}
                  />
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => {
                      const input = document.getElementById(`remarks-${cr.id}`)
                      if (input) updateChangeRequest(cr.id, cr.status, input.value)
                    }}
                  >
                    <Send size={13} /> Reply to Client
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
            No feedback or change requests submitted yet by the client.
          </p>
        )}
      </section>

      {/* ── Section 3: PM Assignment, Scope & Delivery Timeline ── */}
      <section className="surface-card">
        <div className="card-heading">
          <div>
            <h2>Assigned Project Manager & Delivery Timeline</h2>
            <p>Configure PM contact info, kickoff date, target launch date, and scope specifications.</p>
          </div>
          <UserCheck size={18} style={{ color: '#0082f9' }} />
        </div>

        <div className="admin-control-form">
          <div className="form-two">
            <label className="form-field">
              <span>Assigned Project Manager Name</span>
              <input
                value={pmName}
                onChange={(e) => setPmName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
              />
            </label>

            <label className="form-field">
              <span>PM Role / Designation</span>
              <input
                value={pmRole}
                onChange={(e) => setPmRole(e.target.value)}
                placeholder="e.g. Senior Technical Project Manager"
              />
            </label>
          </div>

          <div className="form-two">
            <label className="form-field">
              <span>PM Email Address</span>
              <input
                type="email"
                value={pmEmail}
                onChange={(e) => setPmEmail(e.target.value)}
                placeholder="e.g. rahul.sharma@scaalable.com"
              />
            </label>

            <label className="form-field">
              <span>PM Phone / Direct Contact</span>
              <input
                value={pmPhone}
                onChange={(e) => setPmPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
              />
            </label>
          </div>

          <div className="form-two">
            <label className="form-field">
              <span>Project Kickoff / Start Date</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Target Launch / Delivery Date</span>
              <input
                type="date"
                value={targetLaunchDate}
                onChange={(e) => setTargetLaunchDate(e.target.value)}
              />
            </label>
          </div>

          <label className="form-field">
            <span>Project Scope Summary & Deliverable Specifications</span>
            <textarea
              rows={3}
              placeholder="e.g. • Full stack web platform with React & Spring Boot&#10;• Responsive desktop & mobile layouts&#10;• Cashfree webhook & automated invoicing integration"
              value={scopeSummary}
              onChange={(e) => setScopeSummary(e.target.value)}
            />
          </label>

          <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '10px 0' }} />

          {/* Progress Slider */}
          <div className="form-field">
            <span>Completion Percentage ({progressPercentage}%)</span>
            <div className="progress-slider-row">
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={progressPercentage}
                onChange={(e) => handleSliderChange(e.target.value)}
                aria-label="Progress percentage slider"
              />
              <input
                type="number"
                min="0"
                max="100"
                value={progressPercentage}
                onChange={(e) => handleSliderChange(e.target.value)}
                style={{ width: '70px', height: '36px', textAlign: 'center', fontWeight: 'bold' }}
                aria-label="Progress percentage input"
              />
              <span className="progress-slider-val">%</span>
            </div>
          </div>

          <div className="form-two">
            <label className="form-field">
              <span>Overall Status</span>
              <select value={status} onChange={(e) => handleStatusChange(e.target.value)}>
                <option value="PENDING">Pending (Not Started)</option>
                <option value="IN_PROGRESS">In Progress (Active)</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </label>

            <label className="form-field">
              <span>Estimated Deadline</span>
              <input
                type="date"
                value={estimatedDeadline}
                onChange={(e) => setEstimatedDeadline(e.target.value)}
              />
            </label>
          </div>

          <label className="form-field">
            <span>Completed Notes (Client Overview Highlight)</span>
            <textarea
              rows={2}
              placeholder="Highlights of completed sprint tasks..."
              value={completedDetails}
              onChange={(e) => setCompletedDetails(e.target.value)}
            />
          </label>

          <button
            className="button button-primary"
            onClick={saveProjectManagementDetails}
            disabled={busy}
            style={{ marginTop: '6px', width: 'fit-content' }}
          >
            <Save size={15} /> Save PM, Timeline & Scope
          </button>

          <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '18px 0 10px' }} />

          {/* Budget Setting */}
          <label className="form-field">
            <span>Total Project Cost (₹)</span>
            <input
              type="number"
              min="0"
              step=".01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button className="button button-outline" onClick={saveAmount} disabled={busy} style={{ width: 'fit-content' }}>
              <Save size={15} /> Save Budget Amount
            </button>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              Collected: <b>{money(project.paidAmount ?? 0)}</b> ({project.paidPercent ?? 0}%) · Remaining: <b>{money(project.remainingAmount ?? 0)}</b>
            </span>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '18px 0 10px' }} />

          {/* Monthly Maintenance Fee Configuration (Separate from Project Budget) */}
          <div style={{ display: 'grid', gap: '12px', padding: '14px 16px', background: '#f8fafc', border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 700, fontSize: '14px', color: 'var(--text)' }}>
                <input
                  type="checkbox"
                  checked={maintenanceEnabled}
                  onChange={(e) => setMaintenanceEnabled(e.target.checked)}
                />
                Enable Monthly Maintenance Fee (Separate from Build Budget)
              </label>
              {project.maintenanceEnabled && (
                <StatusBadge status={project.maintenanceStatus || 'DUE'} />
              )}
            </div>

            <div className="form-two">
              <label className="form-field">
                <span>Monthly Maintenance Fee (₹ / month)</span>
                <input
                  type="number"
                  min="0"
                  step=".01"
                  disabled={!maintenanceEnabled}
                  value={monthlyMaintenanceFee}
                  onChange={(e) => setMonthlyMaintenanceFee(e.target.value)}
                  placeholder="e.g. 2500"
                />
              </label>

              <label className="form-field">
                <span>Billing Start Month</span>
                <input
                  type="month"
                  disabled={!maintenanceEnabled}
                  value={maintenanceStartMonth}
                  onChange={(e) => setMaintenanceStartMonth(e.target.value)}
                />
              </label>
            </div>

            {project.maintenanceEnabled && (
              <div style={{ fontSize: '12px', color: '#475569' }}>
                {project.unpaidMaintenanceMonths?.length ? (
                  <span>
                    Due months: <b>{project.unpaidMaintenanceMonths.map(formatMonth).join(', ')}</b> · Total Maintenance Due: <b style={{ color: '#d97706' }}>{money(project.totalMaintenanceDue)}</b>
                  </span>
                ) : (
                  <span style={{ color: '#16a34a' }}>
                    Paid through <b>{project.currentBillingMonthLabel || formatMonth(project.currentBillingMonth)}</b> · Refreshes automatically next month.
                  </span>
                )}
              </div>
            )}

            <button className="button button-primary button-small" onClick={saveMaintenanceSettings} disabled={busy} style={{ width: 'fit-content' }}>
              <Save size={14} /> Save Maintenance Settings
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
