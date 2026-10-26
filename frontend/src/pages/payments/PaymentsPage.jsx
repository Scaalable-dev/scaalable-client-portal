import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, CreditCard, Download, ExternalLink, FileText, Lock, ShieldCheck, Sparkles, Wallet, Zap } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import { formatDate, money } from '../../utils/formatters'
import { launchRazorpayCheckout } from '../../utils/razorpay'

export default function PaymentsPage({ admin = false, embedded = false, project: providedProject }) {
  const params = useParams()
  const projectId = providedProject?.projectId || params.projectId
  const [project, setProject] = useState(providedProject || null)
  const [projects, setProjects] = useState([])
  const [summary, setSummary] = useState(null)
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [successInfo, setSuccessInfo] = useState(null)
  const toast = useToast()

  async function load() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get(`/projects/${projectId}/payments`)
      setSummary(data)
      if (!providedProject) {
        const p = await api.get(`/projects/${projectId}`)
        setProject(p)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (projectId) load()
    else loadProjects()
  }, [projectId])

  async function loadProjects() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get('/projects')
      setProjects(Array.isArray(data) ? data : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const remaining = summary?.remainingAmount ?? project?.totalAmount ?? 0

  function setPresetAmount(amt) {
    const val = Math.min(Number(amt), Number(remaining))
    setAmount(val > 0 ? String(val) : '')
  }

  async function handleRazorpayPayment(e) {
    if (e) e.preventDefault()
    const payAmt = Number(amount)
    if (!payAmt || payAmt <= 0) {
      setError('Please enter a valid amount greater than ₹0')
      return
    }
    if (payAmt > remaining) {
      setError(`Amount cannot exceed the remaining balance of ${money(remaining)}`)
      return
    }

    setBusy(true)
    setError('')
    setSuccessInfo(null)

    try {
      // 1. Create Razorpay order on backend
      const order = await api.post(`/projects/${projectId}/payments/razorpay/order`, {
        amount: payAmt,
        notes: `Payment for project: ${project?.projectName || summary?.projectName || projectId}`
      })

      // 2. Launch Razorpay Checkout Modal
      await launchRazorpayCheckout({
        order,
        onSuccess: async (verifyData) => {
          try {
            // 3. Verify signature on backend & record successful payment
            const verifiedPayment = await api.post(`/projects/${projectId}/payments/razorpay/verify`, verifyData)
            setAmount('')
            setSuccessInfo({
              paymentId: verifiedPayment.transactionId || verifyData.razorpayPaymentId,
              amount: verifiedPayment.amount,
              receiptUrl: verifiedPayment.receiptUrl
            })
            toast(`Payment of ${money(verifiedPayment.amount)} verified and recorded successfully via Razorpay!`)
            await load()
          } catch (err) {
            setError(err.message || 'Signature verification failed.')
            toast('Payment verification failed.')
          } finally {
            setBusy(false)
          }
        },
        onFailure: (errMsg) => {
          setError(errMsg || 'Razorpay payment was cancelled or failed.')
          setBusy(false)
        },
        onDismiss: () => {
          setBusy(false)
        }
      })
    } catch (e) {
      setError(e.message || 'Could not initiate Razorpay order.')
      setBusy(false)
    }
  }

  if (!projectId) {
    return (
      <div className="page-stack">
        <PageHeader
          eyebrow="PROJECT FINANCIALS"
          title="Payments"
          subtitle="Choose a project to view its Razorpay payment history and outstanding balance."
        />
        {error && <ErrorState message={error} onRetry={loadProjects} />}
        {loading ? (
          <LoadingState label="Loading your projects…" />
        ) : projects.length ? (
          <div className="project-picker-grid">
            {projects.map((p) => (
              <Link
                className="project-picker-card"
                key={p.projectId}
                to={admin ? `/admin/projects/${p.projectId}/payments` : `/projects/${p.projectId}/payments`}
              >
                <span className="project-picker-icon">
                  <CreditCard size={20} />
                </span>
                <span className="project-picker-copy">
                  <b>{p.projectName}</b>
                  <small>{p.serviceName || 'Project payments'} · {p.projectStatus || '—'}</small>
                </span>
                <CreditCard size={17} />
              </Link>
            ))}
          </div>
        ) : (
          !error && (
            <EmptyState
              icon={CreditCard}
              title="No projects available"
              description="Payments are tracked separately for each project."
              action={
                <Link className="button button-primary" to={admin ? '/admin/projects' : '/projects'}>
                  View projects
                </Link>
              }
            />
          )
        )}
      </div>
    )
  }

  return (
    <div className={embedded ? 'embedded-page' : 'page-stack'}>
      {!embedded && (
        <>
          <Link className="back-link" to={admin ? `/admin/projects/${projectId}` : `/projects/${projectId}`}>
            <ArrowLeft size={15} /> {project?.projectName || 'Project'}
          </Link>
          <PageHeader
            eyebrow="PROJECT FINANCIALS"
            title={`Payment Gateway${project?.projectName ? ` — ${project.projectName}` : ''}`}
            subtitle="Secure online payments powered by Razorpay for this project."
          />
        </>
      )}

      {embedded && (
        <div className="embedded-toolbar">
          <div>
            <h2>Payments & Invoices — {project?.projectName || 'Project'}</h2>
            <p>Make payments and view Razorpay transaction receipts for this project.</p>
          </div>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={load} />}

      {successInfo && (
        <div className="notice-strip payment-success-banner">
          <CheckCircle2 size={20} color="#16a34a" />
          <div style={{ flex: 1 }}>
            <b>Payment Successful!</b>
            <p style={{ margin: '2px 0 0', fontSize: '13px' }}>
              Razorpay Transaction ID: <code>{successInfo.paymentId}</code> of {money(successInfo.amount)} has been recorded.
            </p>
          </div>
          {successInfo.receiptUrl && (
            <a
              href={successInfo.receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-small button-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <Download size={13} /> Download Receipt
            </a>
          )}
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading payment history…" />
      ) : (
        <>
          <section className="payment-project-banner">
            <div className="payment-banner-icon">
              <Wallet size={20} />
            </div>
            <div>
              <b>Project: {project?.projectName || summary?.projectName || `#${projectId}`}</b>
              <small>All payments are securely processed and verified via Razorpay.</small>
            </div>
            <StatusBadge status={project?.projectStatus} />
          </section>

          <div className="payment-stats">
            <article>
              <span>Total Project Cost</span>
              <b>{money(summary?.totalAmount ?? project?.totalAmount)}</b>
            </article>
            <article>
              <span>Paid (Verified)</span>
              <b className="money-green">{money(summary?.paidAmount)}</b>
            </article>
            <article>
              <span>Remaining Balance</span>
              <b className={remaining > 0 ? 'text-amber' : 'money-green'}>
                {money(remaining)}
              </b>
            </article>
          </div>

          {/* Razorpay Payment Card (Client only) */}
          {!admin && (
            remaining > 0 ? (
              <form className="surface-card razorpay-pay-card" onSubmit={handleRazorpayPayment}>
                <div className="razorpay-card-header">
                  <div>
                    <div className="razorpay-badge-row">
                      <span className="razorpay-logo-tag">
                        <Zap size={13} fill="#0082f9" color="#0082f9" /> RAZORPAY GATEWAY
                      </span>
                      <span className="razorpay-security-pill">
                        <Lock size={11} /> 256-Bit SSL Encrypted
                      </span>
                    </div>
                    <h2>Pay with Razorpay</h2>
                    <p>Pay your project balance instantly using UPI (Google Pay, PhonePe, Paytm), Debit/Credit Cards, or Net Banking.</p>
                  </div>
                </div>

                <div className="razorpay-preset-row">
                  <span className="preset-label">Quick amounts:</span>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => setPresetAmount(remaining)}
                  >
                    Full Balance ({money(remaining)})
                  </button>
                  {remaining >= 2000 && (
                    <button
                      type="button"
                      className="button button-outline button-small"
                      onClick={() => setPresetAmount(Math.round(remaining / 2))}
                    >
                      50% ({money(Math.round(remaining / 2))})
                    </button>
                  )}
                  {remaining >= 4000 && (
                    <button
                      type="button"
                      className="button button-outline button-small"
                      onClick={() => setPresetAmount(Math.round(remaining / 4))}
                    >
                      25% ({money(Math.round(remaining / 4))})
                    </button>
                  )}
                </div>

                <div className="razorpay-form-row">
                  <label className="form-field" style={{ flex: 1, minWidth: '220px' }}>
                    <span>Amount to Pay (₹)</span>
                    <div className="currency-input-wrap">
                      <span className="currency-symbol">₹</span>
                      <input
                        required
                        type="number"
                        min="1"
                        step="any"
                        max={remaining}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="Enter amount to pay"
                        className="currency-input"
                      />
                    </div>
                  </label>

                  <div className="razorpay-action-col">
                    <button
                      type="submit"
                      className="button button-primary razorpay-submit-btn"
                      disabled={busy || !amount || Number(amount) <= 0}
                    >
                      <CreditCard size={17} />
                      {busy ? 'Initiating Razorpay…' : `Pay ${amount ? money(amount) : ''} with Razorpay`}
                    </button>
                  </div>
                </div>

                <div className="razorpay-trust-strip">
                  <div className="trust-item">
                    <ShieldCheck size={16} color="#16a34a" />
                    <span>Instant Verification & Automated Receipt</span>
                  </div>
                  <div className="trust-methods">
                    <span>Accepted: UPI · GPay · PhonePe · Visa · Mastercard · RuPay · NetBanking</span>
                  </div>
                </div>
              </form>
            ) : (
              <div className="surface-card fully-paid-card">
                <CheckCircle2 size={32} color="#16a34a" />
                <div>
                  <h3>Project Fully Paid</h3>
                  <p>All project milestones and invoices have been settled in full. No payment is pending.</p>
                </div>
              </div>
            )
          )}

          {/* Transactions Ledger */}
          <section className="surface-card table-card payment-history-table">
            <div className="card-heading">
              <div>
                <h2>Razorpay Transactions</h2>
                <p>Verified gateway payment history for this project.</p>
              </div>
              <CreditCard size={18} />
            </div>

            {summary?.payments?.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>PAYMENT DATE</th>
                      <th>AMOUNT</th>
                      <th>GATEWAY METHOD</th>
                      <th>STATUS</th>
                      <th>TRANSACTION ID</th>
                      <th>RECEIPT / INVOICE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.payments.map((p) => (
                      <tr key={p.paymentId}>
                        <td>{formatDate(p.paymentDate)}</td>
                        <td>
                          <b className="table-primary">{money(p.amount)}</b>
                        </td>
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
                            <a
                              href={p.receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="table-action button-link"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                            >
                              <Download size={12} /> Receipt
                            </a>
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
                title="No Razorpay payments yet"
                description="Payments made through Razorpay will be recorded here with official receipts."
              />
            )}
          </section>
        </>
      )}
    </div>
  )
}
