import { useEffect, useState } from 'react'
import { BriefcaseBusiness, Edit3, Plus, Power, Save, X } from 'lucide-react'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'

export default function AdminServicesPage() {
  const [services, setServices] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({ name: '', description: '', active: true })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()

  async function load() {
    setLoading(true)
    setError('')
    try {
      const d = await api.get('/admin/services')
      setServices(Array.isArray(d) ? d : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function startCreate() {
    setEditingId(null)
    setForm({ name: '', description: '', active: true })
    setShowForm(true)
  }

  function startEdit(s) {
    setEditingId(s.serviceId)
    setForm({ name: s.name, description: s.description || '', active: s.active !== false })
    setShowForm(true)
  }

  function cancelForm() {
    setShowForm(false)
    setEditingId(null)
    setForm({ name: '', description: '', active: true })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const trimmedName = form.name.trim()
    if (trimmedName.length < 2) {
      setError('Service name must be at least 2 characters.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const payload = { ...form, name: trimmedName, description: form.description.trim() }
      if (editingId) {
        await api.put(`/admin/services/${editingId}`, payload)
        toast('Service updated successfully.')
      } else {
        await api.post('/admin/services', payload)
        toast('Service created successfully.')
      }
      cancelForm()
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleActive(s) {
    try {
      const newStatus = !s.active
      await api.put(`/admin/services/${s.serviceId}`, {
        name: s.name,
        description: s.description || '',
        active: newStatus
      })
      toast(`Service marked as ${newStatus ? 'Active' : 'Inactive'}.`)
      await load()
    } catch (e) {
      toast('Failed to update service status: ' + e.message)
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="SERVICE CATALOGUE"
        title="Manage Services"
        subtitle="Create, configure, and maintain service offerings available to clients."
        actions={
          <button className="button button-primary" onClick={startCreate}>
            <Plus size={16} /> Add Service
          </button>
        }
      />

      {showForm && (
        <form className="surface-card admin-form" onSubmit={handleSubmit} style={{ marginBottom: '20px' }}>
          <div className="card-heading">
            <div>
              <h2>{editingId ? 'Edit Service' : 'Add a Service'}</h2>
              <p>Service details shown in the client catalogue and onboarding flows.</p>
            </div>
            <button type="button" className="icon-button" onClick={cancelForm}>
              <X size={16} />
            </button>
          </div>

          {error && <div className="inline-error">{error}</div>}

          <div className="form-two">
            <label className="form-field">
              <span>Service Name</span>
              <input
                required
                placeholder="e.g. AI Automation Solutions"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span>Description</span>
              <input
                placeholder="Brief summary of service scope and outcomes"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
          </div>

          <label className="checkbox-field" style={{ margin: '12px 0 16px' }}>
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            <b>Active Service</b> — visible to clients in public service catalogue
          </label>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="button button-primary" disabled={busy}>
              <Save size={15} /> {busy ? 'Saving…' : editingId ? 'Update Service' : 'Save Service'}
            </button>
            <button type="button" className="button button-outline" onClick={cancelForm} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && !showForm && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingState label="Loading service catalogue…" />
      ) : services.length ? (
        <section className="surface-card table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SERVICE NAME</th>
                  <th>DESCRIPTION</th>
                  <th>PROJECTS</th>
                  <th>STATUS</th>
                  <th style={{ textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.serviceId}>
                    <td>
                      <b className="table-primary">{s.name}</b>
                    </td>
                    <td>{s.description || '—'}</td>
                    <td>
                      <span className="status-badge tone-info" style={{ fontSize: '11px' }}>
                        {s.projectCount ?? 0} project{(s.projectCount ?? 0) === 1 ? '' : 's'}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${s.active === false ? 'tone-failed' : 'tone-success'}`}>
                        <i /> {s.active === false ? 'Inactive' : 'Active'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="table-action"
                          onClick={() => startEdit(s)}
                          title="Edit service details"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          className="table-action"
                          onClick={() => handleToggleActive(s)}
                          title={s.active ? 'Deactivate service' : 'Activate service'}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            color: s.active ? '#dc2626' : '#16a34a'
                          }}
                        >
                          <Power size={12} /> {s.active ? 'Disable' : 'Enable'}
                        </button>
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
          icon={BriefcaseBusiness}
          title="No services yet"
          description="Add a service to make it available to clients in the catalogue."
          action={
            <button className="button button-primary" onClick={startCreate}>
              <Plus size={15} /> Add First Service
            </button>
          }
        />
      )}
    </div>
  )
}
