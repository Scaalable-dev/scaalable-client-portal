import { useEffect, useState } from 'react'
import { FolderKanban, Mail, Phone, MapPin, Search, Users, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api'
import PageHeader from '../../components/ui/PageHeader'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import { formatDate } from '../../utils/formatters'

export default function ClientsPage() {
  const [clients, setClients] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const d = await api.get('/admin/clients')
      setClients(Array.isArray(d) ? d : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = clients.filter(c =>
    `${c.companyName || ''} ${c.email || ''} ${c.phone || ''} ${c.city || ''} ${c.companyAddress || ''}`
      .toLowerCase()
      .includes(query.toLowerCase())
  )

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="CLIENT DIRECTORY"
        title="Manage Clients"
        subtitle="View registered client accounts, contact details, and their project activity."
      />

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
                  <tr key={c.clientId}>
                    <td>
                      <b className="table-primary">{c.companyName}</b>
                      {c.companyAddress && (
                        <small style={{ display: 'block', color: '#8b9daf', fontSize: '12px', marginTop: '2px' }}>
                          {c.companyAddress}
                        </small>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <Mail size={13} style={{ color: '#0867e8' }} /> {c.email}
                        </span>
                        {c.phone && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#7e90a4' }}>
                            <Phone size={13} /> {c.phone}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        {c.city ? <><MapPin size={13} style={{ color: '#16a36c' }} /> {c.city}</> : '—'}
                      </span>
                    </td>
                    <td>
                      <span
                        className="status-badge tone-progress"
                        style={{ fontWeight: 700, padding: '4px 9px' }}
                      >
                        {c.projectCount ?? 0} project{(c.projectCount ?? 0) === 1 ? '' : 's'}
                      </span>
                    </td>
                    <td>{formatDate(c.registeredAt)}</td>
                    <td>
                      <Link
                        className="table-action"
                        to={`/admin/projects?clientId=${c.clientId}&clientName=${encodeURIComponent(c.companyName)}`}
                      >
                        View Projects <ArrowUpRight size={13} style={{ marginLeft: '4px' }} />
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
          icon={Users}
          title="No clients found"
          description={query ? 'No clients match your search criteria. Try a different term.' : 'Client accounts will appear here after registration.'}
        />
      )}
    </div>
  )
}
