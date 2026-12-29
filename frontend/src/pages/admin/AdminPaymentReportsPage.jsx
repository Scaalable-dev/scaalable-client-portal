import { useEffect, useState } from 'react'
import { CreditCard, Download, ExternalLink, RefreshCw, Zap } from 'lucide-react'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import PaginationBar from '../../components/ui/PaginationBar'
import { formatDate, formatMonth, money } from '../../utils/formatters'

export default function AdminPaymentReportsPage() {
  const [payments, setPayments] = useState([])
  const [summary, setSummary] = useState({ total: 0, successful: 0, pending: 0, failed: 0 })
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const [loading, setLoading] = useState(true)
  const [tableBusy, setTableBusy] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('ALL')
  const toast = useToast()

  async function load({ targetPage = page, targetFilter = filter, tableOnly = false } = {}) {
    if (tableOnly) {
      setTableBusy(true)
    } else {
      setLoading(true)
      setError('')
    }
    try {
      const result = await api.get(`/admin/payments/paged?page=${targetPage}&size=10&status=${encodeURIComponent(targetFilter)}`)
      setPayments(Array.isArray(result?.payments) ? result.payments : [])
      setPage(result?.page ?? targetPage)
      setTotalPages(result?.totalPages ?? 1)
      setTotalElements(result?.totalElements ?? 0)
      setSummary({
        total: result?.totalTransactions ?? 0,
        successful: Number(result?.successfulAmount ?? 0),
        pending: Number(result?.pendingAmount ?? 0),
        failed: Number(result?.failedAmount ?? 0)
      })
    } catch (e) {
      if (tableOnly) {
        toast(e.message || 'Failed to load requested page.')
      } else {
        setError(e.message)
      }
    } finally {
      if (tableOnly) {
        setTableBusy(false)
      } else {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    load({ targetPage: 0, targetFilter: 'ALL' })
  }, [])

  const filtered = payments

  async function exportCsv() {
    let exportRows = filtered
    try {
      const all = await api.get('/admin/payments')
      if (Array.isArray(all)) {
        exportRows = filter === 'ALL' ? all : all.filter((p) => p.paymentStatus === filter)
      }
    } catch {
      // Fall back to current loaded page rows if full export fetch fails
    }
    const rows = [
      ['Payment ID', 'Project', 'Date', 'Amount', 'Gateway Method', 'Status', 'Cashfree Payment ID', 'Cashfree Order ID'],
      ...exportRows.map((p) => [
        p.paymentId,
        p.projectName || (p.projectId ? `PRJ-${p.projectId}` : ''),
        p.paymentDate || '',
        p.amount || 0,
        p.paymentMethod || 'CASHFREE',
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
    a.download = `cashfree-payments-report-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="PAYMENT ANALYTICS"
        title="Cashfree Payment Reports"
        subtitle="Review verified Cashfree transactions, gateway settlements, and client receipts across projects."
        actions={
          <>
            <button className="button button-outline" onClick={() => load({ targetPage: page, targetFilter: filter })} disabled={loading || tableBusy}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button className="button button-primary" onClick={exportCsv}>
              <Download size={15} /> Export CSV
            </button>
          </>
        }
      />

      <div className="stats-grid">
        <StatCard icon={CreditCard} label="Total Transactions" value={summary.total} note="All Cashfree gateway charges" tone="blue" />
        <StatCard icon={CreditCard} label="Verified Successful" value={money(summary.successful)} note="Captured & verified in bank" tone="green" />
        <StatCard icon={CreditCard} label="Pending Checkout" value={money(summary.pending)} note="Orders awaiting user completion" tone="amber" />
        <StatCard icon={CreditCard} label="Failed / Cancelled" value={money(summary.failed)} note="Unsuccessful gateway attempts" tone="purple" />
      </div>

      <section className="surface-card table-card">
        <div className="card-heading">
          <div>
            <h2>Recent Cashfree Transactions</h2>
            <p>Comprehensive transaction log with payment and order IDs.</p>
          </div>
          <select
            className="toolbar-select"
            value={filter}
            onChange={(e) => {
              const nextStatus = e.target.value
              setFilter(nextStatus)
              setPage(0)
              load({ targetPage: 0, targetFilter: nextStatus, tableOnly: true })
            }}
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
          <>
          <div className="table-wrap" style={{ opacity: tableBusy ? 0.55 : 1, transition: 'opacity 0.15s ease' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>DATE</th>
                  <th>PROJECT</th>
                  <th>CATEGORY</th>
                  <th>AMOUNT</th>
                  <th>GATEWAY METHOD</th>
                  <th>STATUS</th>
                  <th>CASHFREE PAYMENT ID</th>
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
                    <td>
                      <span className="status-badge tone-progress" style={{ fontSize: '11px' }}>
                        {p.paymentType || 'PROJECT'}
                      </span>
                      {p.maintenanceMonths && (
                        <small style={{ display: 'block', color: '#64748b', fontSize: '11px', marginTop: '2px' }}>
                          {p.maintenanceMonths.split(',').map(formatMonth).join(', ')}
                        </small>
                      )}
                    </td>
                    <td>{money(p.amount)}</td>
                    <td>
                      <span className="cashfree-method-pill">
                        <Zap size={11} /> {p.paymentMethod || 'CASHFREE'}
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
                              await api.download(p.receiptUrl, `Receipt-${p.transactionId || p.paymentId}.pdf`)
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
          <PaginationBar
            page={page}
            totalPages={totalPages}
            totalItems={totalElements}
            pageSize={10}
            loading={tableBusy}
            onPageChange={(nextPage) => {
              setPage(nextPage)
              load({ targetPage: nextPage, targetFilter: filter, tableOnly: true })
            }}
          />
          </>
        ) : (
          <EmptyState
            icon={CreditCard}
            title="No Cashfree transactions found"
            description="When clients make payments through Cashfree, verified records will appear here."
          />
        )}
      </section>

      <p className="auth-subtitle">
        Transactions are verified via Cashfree Payments PG API v3 and recorded directly to the project ledger.
      </p>
    </div>
  )
}
