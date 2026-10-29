import { useEffect, useMemo, useState } from 'react'
import { CreditCard, Download, ExternalLink, RefreshCw, Zap } from 'lucide-react'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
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
  const toast = useToast()

  async function load() {
    setLoading(true)
    setError('')
    try {
      const result = await api.get('/admin/payments')
      setPayments(Array.isArray(result) ? result : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const summary = useMemo(() => {
    const sum = (status) =>
      payments
        .filter((p) => p.paymentStatus === status)
        .reduce((total, p) => total + Number(p.amount || 0), 0)
    return {
      total: payments.length,
      successful: sum('SUCCESS'),
      pending: sum('PENDING'),
      failed: sum('FAILED')
    }
  }, [payments])

  const filtered = filter === 'ALL' ? payments : payments.filter((p) => p.paymentStatus === filter)

  function exportCsv() {
    const rows = [
      ['Payment ID', 'Project', 'Date', 'Amount', 'Gateway Method', 'Status', 'Razorpay Payment ID', 'Razorpay Order ID'],
      ...filtered.map((p) => [
        p.paymentId,
        p.projectName || (p.projectId ? `PRJ-${p.projectId}` : ''),
        p.paymentDate || '',
        p.amount || 0,
        p.paymentMethod || 'RAZORPAY',
        p.paymentStatus || '',
        p.transactionId || '',
        p.orderId || ''
      ])
    ]
    const csv = rows
      .map((row) => row.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `razorpay-payments-report-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="PAYMENT ANALYTICS"
        title="Razorpay Payment Reports"
        subtitle="Review verified Razorpay transactions, gateway settlements, and client receipts across projects."
        actions={
          <>
            <button className="button button-outline" onClick={load} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button className="button button-primary" onClick={exportCsv}>
              <Download size={15} /> Export CSV
            </button>
          </>
        }
      />

      <div className="stats-grid">
        <StatCard icon={CreditCard} label="Total Transactions" value={summary.total} note="All Razorpay gateway charges" tone="blue" />
        <StatCard icon={CreditCard} label="Verified Successful" value={money(summary.successful)} note="Captured & verified in bank" tone="green" />
        <StatCard icon={CreditCard} label="Pending Checkout" value={money(summary.pending)} note="Orders awaiting user completion" tone="amber" />
        <StatCard icon={CreditCard} label="Failed / Cancelled" value={money(summary.failed)} note="Unsuccessful gateway attempts" tone="purple" />
      </div>

      <section className="surface-card table-card">
        <div className="card-heading">
          <div>
            <h2>Recent Razorpay Transactions</h2>
            <p>Comprehensive transaction log with payment and order IDs.</p>
          </div>
          <select
            className="toolbar-select"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter payments"
          >
            <option value="ALL">All statuses</option>
            <option value="SUCCESS">Success</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>

        {error && <ErrorState message={error} onRetry={load} />}

        {loading ? (
          <LoadingState label="Loading payment reports…" />
        ) : filtered.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>DATE</th>
                  <th>PROJECT</th>
                  <th>AMOUNT</th>
                  <th>GATEWAY METHOD</th>
                  <th>STATUS</th>
                  <th>RAZORPAY PAYMENT ID</th>
                  <th>RECEIPT</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => (
                  <tr key={p.paymentId || i}>
                    <td>{formatDate(p.paymentDate)}</td>
                    <td>
                      <b className="table-primary">
                        {p.projectName || (p.projectId ? `PRJ-${String(p.projectId).padStart(4, '0')}` : '—')}
                      </b>
                    </td>
                    <td>{money(p.amount)}</td>
                    <td>
                      <span className="razorpay-method-pill">
                        <Zap size={11} /> {p.paymentMethod || 'RAZORPAY'}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={p.paymentStatus} />
                    </td>
                    <td>
                      <small style={{ fontFamily: 'monospace', color: '#475569' }}>
                        {p.transactionId || p.orderId || '—'}
                      </small>
                    </td>
                    <td>
                      {p.receiptUrl ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.download(p.receiptUrl, `Receipt-${p.transactionId || p.paymentId}.html`)
                            } catch (err) {
                              toast(err.message || 'Could not download receipt.')
                            }
                          }}
                          className="table-action button-link"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            color: '#0082f9',
                            cursor: 'pointer',
                            fontSize: '12px',
                            fontWeight: 600
                          }}
                        >
                          <Download size={12} /> Receipt
                        </button>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={CreditCard}
            title="No Razorpay transactions found"
            description="When clients make payments through Razorpay, verified records will appear here."
          />
        )}
      </section>

      <p className="auth-subtitle">
        Transactions are cryptographically verified via Razorpay HMAC-SHA256 signatures and recorded directly to the project ledger.
      </p>
    </div>
  )
}
