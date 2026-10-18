import { useEffect, useState } from 'react'
import { ArrowLeft, CreditCard, FileText, FolderKanban, Mail, MapPin, Phone, Save, Users, ExternalLink } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import { formatDate, money } from '../../utils/formatters'

export default function AdminProjectDetailsPage() {
  const { projectId } = useParams()
  const [project, setProject] = useState(null)
  const [status, setStatus] = useState('PENDING')
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()

  async function load() {
    setLoading(true)
    setError('')
    try {
      const d = await api.get(`/projects/${projectId}`)
      setProject(d)
      setStatus(d.projectStatus || 'PENDING')
      setAmount(d.totalAmount ?? '')
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [projectId])

  async function saveStatus() {
    setBusy(true)
    setError('')
    try {
      await api.patch(`/admin/projects/${projectId}/status`, { projectStatus: status })
      toast('Project status updated successfully.')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function saveAmount() {
    setBusy(true)
    setError('')
    try {
      await api.patch(`/admin/projects/${projectId}/amount`, { totalAmount: Number(amount) })
      toast('Project budget updated successfully.')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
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
          <span>Service</span>
          <b>{project.serviceName || '—'}</b>
        </div>
        <div>
          <span>Agreed Budget</span>
          <b>{money(project.totalAmount)}</b>
        </div>
        <div>
          <span>Status</span>
          <StatusBadge status={project.projectStatus} />
        </div>
      </div>

      <div className="admin-edit-grid">
        {/* Project Details & Quick Links */}
        <section className="surface-card">
          <div className="card-heading">
            <div>
              <h2>Project Information</h2>
              <p>Delivery scope and project metadata.</p>
            </div>
            <FolderKanban size={18} />
          </div>
          <dl className="details-list">
            <div>
              <dt>Project Name</dt>
              <dd><b>{project.projectName}</b></dd>
            </div>
            <div>
              <dt>Service</dt>
              <dd>{project.serviceName || '—'}</dd>
            </div>
            <div>
              <dt>Description</dt>
              <dd>{project.description || 'No description provided'}</dd>
            </div>
            <div>
              <dt>Total Cost</dt>
              <dd><b>{money(project.totalAmount)}</b></dd>
            </div>
            <div>
              <dt>Created On</dt>
              <dd>{formatDate(project.createdAt)}</dd>
            </div>
          </dl>
          <div className="admin-detail-links">
            <Link to={`/admin/projects/${projectId}/documents`}>
              <FileText size={17} /> Project Documents <span>→</span>
            </Link>
            <Link to={`/admin/projects/${projectId}/payments`}>
              <CreditCard size={17} /> Project Payments <span>→</span>
            </Link>
          </div>
        </section>

        {/* Client Contact & Profile Details */}
        <section className="surface-card">
          <div className="card-heading">
            <div>
              <h2>Client Details</h2>
              <p>Contact information for the client owner.</p>
            </div>
            <Users size={18} />
          </div>
          <dl className="details-list">
            <div>
              <dt>Company Name</dt>
              <dd><b>{project.companyName || '—'}</b></dd>
            </div>
            <div>
              <dt>Email Address</dt>
              <dd>
                {project.clientEmail ? (
                  <a href={`mailto:${project.clientEmail}`} style={{ color: '#0867e8', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Mail size={13} /> {project.clientEmail}
                  </a>
                ) : '—'}
              </dd>
            </div>
            <div>
              <dt>Phone Number</dt>
              <dd>
                {project.clientPhone ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Phone size={13} /> {project.clientPhone}
                  </span>
                ) : '—'}
              </dd>
            </div>
            <div>
              <dt>City / Location</dt>
              <dd>
                {project.clientCity ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <MapPin size={13} /> {project.clientCity}
                  </span>
                ) : '—'}
              </dd>
            </div>
            {project.companyAddress && (
              <div>
                <dt>Address</dt>
                <dd>{project.companyAddress}</dd>
              </div>
            )}
          </dl>

          {project.clientId && (
            <div className="admin-detail-links">
              <Link to={`/admin/projects?clientId=${project.clientId}&clientName=${encodeURIComponent(project.companyName || '')}`}>
                <ExternalLink size={16} /> View all projects by this client <span>→</span>
              </Link>
            </div>
          )}
        </section>
      </div>

      {/* Admin Controls: Update Status and Budget */}
      <section className="surface-card" style={{ maxWidth: '700px' }}>
        <div className="card-heading">
          <div>
            <h2>Admin Management Controls</h2>
            <p>Update the delivery status and total agreed budget for this project.</p>
          </div>
        </div>
        <div className="admin-control-form">
          <label className="form-field">
            <span>Project Status</span>
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </label>
          <button className="button button-primary" onClick={saveStatus} disabled={busy}>
            <Save size={15} /> Save Status
          </button>

          <label className="form-field" style={{ marginTop: '10px' }}>
            <span>Total Project Cost (₹)</span>
            <input
              type="number"
              min="0"
              step=".01"
              value={amount}
              onChange={e => setAmount(e.target.value)}
            />
          </label>
          <button className="button button-outline" onClick={saveAmount} disabled={busy}>
            <Save size={15} /> Save Amount
          </button>
        </div>
      </section>
    </div>
  )
}
