import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HelpCircle,
  MessageSquare,
  MessageSquarePlus,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X
} from 'lucide-react'
import { api } from '../../../services/api'
import { useToast } from '../../../context/ToastContext'
import LoadingState from '../../../components/ui/LoadingState'
import ErrorState from '../../../components/ui/ErrorState'
import EmptyState from '../../../components/ui/EmptyState'
import { formatDate } from '../../../utils/formatters'

export default function ProjectFeedbackTab({ project }) {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM'
  })

  const toast = useToast()

  async function loadRequests() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get(`/projects/${project.projectId}/change-requests`)
      setRequests(Array.isArray(data) ? data : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (project?.projectId) {
      loadRequests()
    }
  }, [project?.projectId])

  async function handleSubmit(e) {
    e.preventDefault()
    const title = form.title.trim()
    const description = form.description.trim()
    if (title.length < 3 || title.length > 150) {
      const msg = 'Change request title must be between 3 and 150 characters.'
      setError(msg)
      toast(msg)
      return
    }
    if (description.length < 5 || description.length > 5000) {
      const msg = 'Change request description must be between 5 and 5000 characters.'
      setError(msg)
      toast(msg)
      return
    }

    setBusy(true)
    setError('')
    try {
      await api.post(`/projects/${project.projectId}/change-requests`, {
        ...form,
        title,
        description
      })
      toast('Change request submitted successfully. The Project Manager has been notified.')
      setForm({ title: '', description: '', priority: 'MEDIUM' })
      setShowForm(false)
      await loadRequests()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const priorityColors = {
    LOW: { bg: '#f1f5f9', color: '#475569' },
    MEDIUM: { bg: '#eff6ff', color: '#2563eb' },
    HIGH: { bg: '#fef3c7', color: '#d97706' },
    URGENT: { bg: '#fee2e2', color: '#dc2626' }
  }

  const statusTones = {
    SUBMITTED: 'tone-pending',
    IN_REVIEW: 'tone-active',
    APPROVED: 'tone-success',
    RESOLVED: 'tone-success',
    REJECTED: 'tone-failed'
  }

  async function handleDelete(id) {
    if (!window.confirm('Are you sure you want to delete this change request?')) return
    setBusy(true)
    try {
      await api.delete(`/projects/${project.projectId}/change-requests/${id}`)
      toast('Change request removed.')
      await loadRequests()
    } catch (e) {
      toast('Failed to delete: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* ── Header Card ── */}
      <section className="surface-card">
        <div className="card-heading" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2>Client Feedback & Change Requests</h2>
            <p>
              Submit revisions, feature requests, or scope questions directly to your Project Manager with live status tracking.
            </p>
          </div>
          <button
            className="button button-primary"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? 'Cancel' : 'New Change Request / Feedback'}
          </button>
        </div>

        {/* Notice Strip */}
        <div className="notice-strip" style={{ marginTop: '12px' }}>
          <Sparkles size={16} style={{ color: '#0082f9' }} />
          <span>
            Every request submitted here is tracked by your Project Manager. You will see direct status updates and review remarks right inside this tab.
          </span>
        </div>
      </section>

      {/* ── Submission Form ── */}
      {showForm && (
        <form className="surface-card admin-form" onSubmit={handleSubmit}>
          <div className="card-heading">
            <div>
              <h3>Submit a Change Request or Feedback</h3>
              <p>Be specific about what you would like modified or added.</p>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => setShowForm(false)}
            >
              <X size={16} />
            </button>
          </div>

          {error && <div className="inline-error">{error}</div>}

          <div className="form-two">
            <label className="form-field">
              <span>Title / Subject</span>
              <input
                required
                placeholder="e.g. Add payment gateway invoice generation"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span>Priority Level</span>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="LOW">Low (Nice to have)</option>
                <option value="MEDIUM">Medium (Standard priority)</option>
                <option value="HIGH">High (Urgent milestone requirement)</option>
                <option value="URGENT">Urgent (Critical blocker)</option>
              </select>
            </label>
          </div>

          <label className="form-field">
            <span>Detailed Description & Requirements</span>
            <textarea
              required
              rows={4}
              placeholder="Describe the requested change, feedback, or scope adjustment in detail..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>

          <button
            type="submit"
            className="button button-primary"
            disabled={busy}
            style={{ width: 'fit-content' }}
          >
            <Send size={15} /> {busy ? 'Submitting…' : 'Submit to Project Manager'}
          </button>
        </form>
      )}

      {/* ── List of Requests ── */}
      {!showForm && error && <ErrorState message={error} onRetry={loadRequests} />}
      {loading ? (
        <LoadingState label="Loading change requests & feedback…" />
      ) : requests.length ? (
        <div style={{ display: 'grid', gap: '14px' }}>
          {requests.map((r) => {
            const priorityStyle = priorityColors[r.priority] || priorityColors.MEDIUM
            const statusClass = statusTones[r.status] || 'tone-pending'

            return (
              <article
                key={r.id}
                className="surface-card"
                style={{ padding: '18px', border: '1px solid var(--line)' }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: priorityStyle.bg,
                          color: priorityStyle.color
                        }}
                      >
                        {r.priority} PRIORITY
                      </span>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        Submitted {formatDate(r.createdAt)}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '16px', margin: 0, color: 'var(--text)' }}>
                      {r.title}
                    </h3>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`status-badge ${statusClass}`}>
                      <i /> {r.status.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      className="icon-button"
                      title="Delete request"
                      onClick={() => handleDelete(r.id)}
                      style={{ color: '#94a3b8' }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <p style={{ margin: '12px 0 14px', fontSize: '13.5px', color: 'var(--muted)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {r.description}
                </p>

                {/* PM Remarks / Feedback Callout */}
                {r.adminRemarks ? (
                  <div
                    style={{
                      background: 'rgba(0, 130, 249, 0.05)',
                      borderLeft: '3px solid #0082f9',
                      padding: '12px 14px',
                      borderRadius: '0 6px 6px 0',
                      marginTop: '12px'
                    }}
                  >
                    <b style={{ fontSize: '12.5px', color: '#0082f9', display: 'block', marginBottom: '4px' }}>
                      Project Manager Response:
                    </b>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text)', lineHeight: 1.5 }}>
                      {r.adminRemarks}
                    </p>
                    {r.updatedAt && (
                      <small style={{ display: 'block', marginTop: '6px', color: '#64748b', fontSize: '11px' }}>
                        Updated {formatDate(r.updatedAt)}
                      </small>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic', marginTop: '8px' }}>
                    Status: Awaiting review by Project Manager.
                  </div>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={MessageSquarePlus}
          title="No change requests or feedback submitted"
          description="Have changes or questions regarding the project? Submit your feedback here to keep everything documented in one place."
          action={
            <button
              className="button button-primary button-small"
              onClick={() => setShowForm(true)}
            >
              <Plus size={14} /> Submit First Request
            </button>
          }
        />
      )}
    </div>
  )
}
