import { useEffect, useState } from 'react'
import { FolderKanban, Search, X, Users, Eye } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../services/api'
import PageHeader from '../../components/ui/PageHeader'
import StatusBadge from '../../components/ui/StatusBadge'
import ProjectProgressBar from '../../components/ui/ProjectProgressBar'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import { formatDate, money } from '../../utils/formatters'

export default function AdminProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const clientFilterId = searchParams.get('clientId')
  const clientFilterName = searchParams.get('clientName')

  const [projects, setProjects] = useState([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingCRMap, setPendingCRMap] = useState({})
  const [totalPendingCR, setTotalPendingCR] = useState(0)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const url = clientFilterId ? `/admin/projects?clientId=${clientFilterId}` : '/admin/projects'
      const [d, crs] = await Promise.all([
        api.get(url).catch(() => api.get(clientFilterId ? `/projects?clientId=${clientFilterId}` : '/projects')),
        api.get('/admin/change-requests').catch(() => [])
      ])
      setProjects(Array.isArray(d) ? d : [])

      const map = {}
      let totalPending = 0
      if (Array.isArray(crs)) {
        crs.forEach(cr => {
          if (cr.status === 'SUBMITTED' || cr.status === 'IN_REVIEW') {
            map[cr.projectId] = (map[cr.projectId] || 0) + 1
            totalPending++
          }
        })
      }
      setPendingCRMap(map)
      setTotalPendingCR(totalPending)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [clientFilterId])

  function clearClientFilter() {
    searchParams.delete('clientId')
    searchParams.delete('clientName')
    setSearchParams(searchParams)
  }

  const filtered = projects.filter(p => {
    const text = `${p.projectName || ''} ${p.companyName || p.clientName || ''} ${p.serviceName || ''} ${p.clientEmail || ''} ${p.clientCity || ''}`.toLowerCase()
    const matchesQuery = text.includes(query.toLowerCase())
    const matchesFilter = filter === 'ALL' || p.projectStatus === filter
    return matchesQuery && matchesFilter
  })

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="PROJECT OVERSIGHT"
        title="Manage Projects"
        subtitle="Review all client projects, update delivery status, and manage budgets."
      />

      {totalPendingCR > 0 && (
        <div
          style={{
            background: 'rgba(245, 158, 11, 0.08)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            borderRadius: 'var(--radius-sm)',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <span style={{ fontSize: '16px' }}>🔔</span>
            <span style={{ fontSize: '13px', color: '#b45309' }}>
              <b>{totalPendingCR} client change request{totalPendingCR > 1 ? 's' : ''}</b> waiting for Project Manager review across projects.
            </span>
          </div>
          <Link
            to="/admin/support?tab=feedback"
            className="button button-small"
            style={{
              background: '#d97706',
              color: '#fff',
              border: 'none',
              fontWeight: 700,
              fontSize: '12px',
              padding: '6px 14px'
            }}
          >
            Review All in Support Console ↗
          </Link>
        </div>
      )}

      {clientFilterName && (
        <div className="notice-strip" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={16} /> Filtered by Client: <b>{clientFilterName}</b> ({projects.length} project{projects.length === 1 ? '' : 's'})
          </span>
          <button
            type="button"
            className="button button-small button-outline"
            onClick={clearClientFilter}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            <X size={14} /> Clear client filter
          </button>
        </div>
      )}

      <div className="toolbar-row">
        <label className="search-input">
          <Search size={17} />
          <input
            placeholder="Search by project, client, service…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </label>
        <select className="toolbar-select" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="ALL">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
        </select>
        <span className="muted-count">{filtered.length} project{filtered.length === 1 ? '' : 's'}</span>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingState label="Loading projects…" />
      ) : filtered.length ? (
        <section className="surface-card table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>PROJECT NAME</th>
                  <th>CLIENT</th>
                  <th>SERVICE</th>
                  <th>PROGRESS & STATUS</th>
                  <th>BUDGET</th>
                  <th>CREATED ON</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => (
                  <tr key={p.projectId}>
                    <td>
                      <b className="table-primary">{p.projectName}</b>
                      {pendingCRMap[p.projectId] ? (
                        <div>
                          <Link
                            to={`/admin/support?tab=feedback&query=${encodeURIComponent(p.projectName)}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              background: '#fef3c7',
                              color: '#b45309',
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '4px',
                              marginTop: '4px',
                              textDecoration: 'none'
                            }}
                            title="Click to review client change requests in Support Console"
                          >
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#d97706' }} />
                            {pendingCRMap[p.projectId]} Change Request{pendingCRMap[p.projectId] > 1 ? 's' : ''} Pending ↗
                          </Link>
                        </div>
                      ) : null}
                      {p.description && (
                        <small style={{ display: 'block', color: '#8b9daf', fontSize: '12px', marginTop: '2px', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.description}
                        </small>
                      )}
                    </td>
                    <td>
                      <div>
                        <b>{p.companyName || p.clientName || '—'}</b>
                        {p.clientEmail && (
                          <small style={{ display: 'block', color: '#8b9daf', fontSize: '12px' }}>
                            {p.clientEmail}
                          </small>
                        )}
                      </div>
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
                    <td>
                      <b>{money(p.totalAmount)}</b>
                      <small style={{ display: 'block', fontSize: '11px', color: '#16a34a' }}>
                        {p.paidPercent ?? 0}% paid
                      </small>
                      {p.maintenanceEnabled && (
                        <small style={{ display: 'block', fontSize: '11px', color: p.totalMaintenanceDue > 0 ? '#d97706' : '#64748b' }}>
                          Maint: {money(p.monthlyMaintenanceFee)}/mo
                        </small>
                      )}
                    </td>
                    <td>{formatDate(p.createdAt)}</td>
                    <td>
                      <Link className="table-action" to={`/admin/projects/${p.projectId}`}>
                        <Eye size={13} style={{ marginRight: '4px' }} /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description={query || filter !== 'ALL' || clientFilterId ? 'Try clearing your search or status filter.' : 'Client projects will appear here.'}
        />
      )}
    </div>
  )
}
