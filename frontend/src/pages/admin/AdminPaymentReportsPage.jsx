import { useEffect, useMemo, useState } from 'react'
import { CreditCard, Download, RefreshCw } from 'lucide-react'
import { api } from '../../services/api'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import { formatDate, money } from '../../utils/formatters'

export default function AdminPaymentReportsPage() {
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('ALL')

  async function load() {
    setLoading(true); setError('')
    try {
      const result = await api.get('/admin/payments')
      setPayments(Array.isArray(result) ? result : [])
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const summary = useMemo(() => {
    const sum = status => payments.filter(p => p.paymentStatus === status).reduce((total, p) => total + Number(p.amount || 0), 0)
    return { total: payments.length, successful: sum('SUCCESS'), pending: sum('PENDING'), failed: sum('FAILED') }
  }, [payments])
  const filtered = filter === 'ALL' ? payments : payments.filter(p => p.paymentStatus === filter)
  function exportCsv() {
    const rows = [['Payment ID','Project','Client','Date','Amount','Method','Status','Transaction ID'], ...filtered.map(p => [p.paymentId, p.project?.projectName || '', p.project?.client?.companyName || '', p.paymentDate || p.createdAt || '', p.amount || 0, p.paymentMethod || '', p.paymentStatus || '', p.transactionId || ''])]
    const csv = rows.map(row => row.map(v => `"${String(v ?? '').replaceAll('"','""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a'); a.href = url; a.download = 'client-portal-payment-report.csv'; a.click(); URL.revokeObjectURL(url)
  }

  return <div className="page-stack">
    <PageHeader eyebrow="PAYMENT ANALYTICS" title="Payment Reports" subtitle="Review payment transactions and status across client projects." actions={<><button className="button button-outline" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button><button className="button button-primary" onClick={exportCsv}><Download size={15}/> Export CSV</button></>} />
    <div className="stats-grid">
      <StatCard icon={CreditCard} label="Transactions" value={summary.total} note="All recorded payments" tone="blue" />
      <StatCard icon={CreditCard} label="Successful payments" value={money(summary.successful)} note="Verified successful ledger entries" tone="green" />
      <StatCard icon={CreditCard} label="Pending payments" value={money(summary.pending)} note="Awaiting confirmation" tone="amber" />
      <StatCard icon={CreditCard} label="Failed payments" value={money(summary.failed)} note="Unsuccessful transactions" tone="purple" />
    </div>
    <section className="surface-card table-card">
      <div className="card-heading"><div><h2>Recent Payments</h2><p>Financial details are shown only in the Payments section.</p></div><select className="toolbar-select" value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter payments"><option value="ALL">All statuses</option><option value="SUCCESS">Success</option><option value="PENDING">Pending</option><option value="FAILED">Failed</option></select></div>
      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? <LoadingState label="Loading payment report…" /> : filtered.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>DATE</th><th>PROJECT</th><th>CLIENT</th><th>AMOUNT</th><th>METHOD</th><th>STATUS</th><th>TRANSACTION ID</th></tr></thead><tbody>{filtered.map((p, i) => <tr key={p.paymentId || i}><td>{formatDate(p.paymentDate || p.createdAt)}</td><td><b className="table-primary">{p.project?.projectName || `Project #${p.project?.projectId || '—'}`}</b></td><td>{p.project?.client?.companyName || '—'}</td><td>{money(p.amount)}</td><td>{p.paymentMethod || '—'}</td><td><StatusBadge status={p.paymentStatus} /></td><td>{p.transactionId || '—'}</td></tr>)}</tbody></table></div> : <EmptyState icon={CreditCard} title="No payment records" description="Payment transactions will appear here when projects have payments." />}
    </section>
    <p className="auth-subtitle">Payment status and totals are based on records returned by the backend. Pending records are not proof of a completed bank or gateway charge.</p>
  </div>
}
