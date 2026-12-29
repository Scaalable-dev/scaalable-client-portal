import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  Receipt,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap
} from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import PaginationBar from '../../components/ui/PaginationBar'
import { formatDate, formatMonth, money } from '../../utils/formatters'
import { launchCashfreeCheckout } from '../../utils/cashfree'

export default function PaymentsPage({ admin = false, embedded = false, project: providedProject, onProjectUpdated }) {
  const { user } = useAuth()
  const isAdmin = Boolean(admin || user?.role === 'ADMIN')

  const params = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const projectId = providedProject?.projectId || params.projectId

  const [project, setProject] = useState(providedProject || null)
  const [projects, setProjects] = useState([])
  const [summary, setSummary] = useState(null)

  // Payment Selection State (Checkboxes for Project Budget and/or Monthly Maintenance)
  const [payProjectSelected, setPayProjectSelected] = useState(true)
  const [payMaintenanceSelected, setPayMaintenanceSelected] = useState(false)
  const [payOption, setPayOption] = useState('FULL')
  const [customAmount, setCustomAmount] = useState('')

  const [loading, setLoading] = useState(true)
  const [tableBusy, setTableBusy] = useState(false)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [payError, setPayError] = useState('')
  const [successInfo, setSuccessInfo] = useState(null)
  const toast = useToast()

  async function load({ silent = false, targetPage = page, tableOnly = false } = {}) {
    if (tableOnly) {
      setTableBusy(true)
    } else if (!silent) {
      setLoading(true)
      setError('')
    }
    try {
      const data = await api.get(`/projects/${projectId}/payments?page=${targetPage}&size=10`)
      setSummary(data)
      if (typeof data?.page === 'number') {
        setPage(data.page)
      }
      if (!providedProject && !tableOnly) {
        const p = await api.get(`/projects/${projectId}`)
        setProject(p)
      }
    } catch (e) {
      if (tableOnly) {
        toast(e.message || 'Could not load requested payment page.')
      } else if (!silent) {
        setError(e.message)
      }
    } finally {
      if (tableOnly) {
        setTableBusy(false)
      } else if (!silent) {
        setLoading(false)
      }
    }
  }

  async function loadProjects() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get('/projects')
      const list = Array.isArray(data) ? data : []
      setProjects(list)

      // If client has only 1 project and accessed /payments directly, navigate straight to it
      if (list.length === 1 && !isAdmin && !projectId) {
        navigate(`/projects/${list[0].projectId}/payments`, { replace: true })
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const rem = Math.max(0, Number(summary?.remainingAmount ?? 0))
    const mDue = Math.max(0, Number(summary?.totalMaintenanceDue ?? 0))
    setPayProjectSelected(rem > 0)
    setPayMaintenanceSelected(mDue > 0)
  }, [summary?.projectId, summary?.remainingAmount, summary?.totalMaintenanceDue])

  useEffect(() => {
    setPage(0)
    if (projectId) {
      load({ targetPage: 0 })
    } else {
      loadProjects()
    }
  }, [projectId])

  // Verify returning Cashfree redirect flow (?order_id=...)
  useEffect(() => {
    const returnedOrderId = searchParams.get('order_id')
    if (!projectId || !returnedOrderId || isAdmin) return

    let active = true
    async function verifyRedirectOrder() {
      setBusy(true)
      setPayError('')
      try {
        const verifiedPayment = await api.post(`/projects/${projectId}/payments/cashfree/verify`, {
          orderId: returnedOrderId,
          paymentMethod: 'CASHFREE'
        })
        if (!active) return
        setSuccessInfo({
          paymentId: verifiedPayment.transactionId || returnedOrderId,
          amount: verifiedPayment.amount,
          receiptUrl: verifiedPayment.receiptUrl
        })
        toast(`Payment of ${money(verifiedPayment.amount)} verified and recorded successfully via Cashfree!`)
        setPage(0)
        await load({ silent: true, targetPage: 0 })
        if (onProjectUpdated) await onProjectUpdated()
      } catch (err) {
        if (!active) return
        setPayError(err.message || 'Could not verify Cashfree payment.')
      } finally {
        if (active) {
          setBusy(false)
          const next = new URLSearchParams(searchParams)
          next.delete('order_id')
          setSearchParams(next, { replace: true })
        }
      }
    }

    verifyRedirectOrder()
    return () => { active = false }
  }, [projectId, searchParams, isAdmin])

  const totalCost = Number(summary?.totalAmount ?? project?.totalAmount ?? 0)
  const paidCost = Number(summary?.paidAmount ?? project?.paidAmount ?? 0)
  const remaining = Math.max(0, Number(summary?.remainingAmount ?? (totalCost - paidCost)))
  const paidPercent = summary?.paidPercent ?? (totalCost > 0 ? Math.min(100, Math.round((paidCost / totalCost) * 100)) : 100)

  const maintEnabled = Boolean(summary?.maintenanceEnabled ?? project?.maintenanceEnabled)
  const maintFee = Number(summary?.monthlyMaintenanceFee ?? project?.monthlyMaintenanceFee ?? 0)
  const maintDue = Math.max(0, Number(summary?.totalMaintenanceDue ?? project?.totalMaintenanceDue ?? 0))
  const unpaidMaintMonths = Array.isArray(summary?.unpaidMaintenanceMonths)
    ? summary.unpaidMaintenanceMonths
    : (Array.isArray(project?.unpaidMaintenanceMonths) ? project.unpaidMaintenanceMonths : [])
  const overdueMaintMonths = Array.isArray(summary?.overdueMaintenanceMonths)
    ? summary.overdueMaintenanceMonths
    : (Array.isArray(project?.overdueMaintenanceMonths) ? project.overdueMaintenanceMonths : [])
  const maintMonthLabel = summary?.currentBillingMonthLabel || project?.currentBillingMonthLabel || formatMonth(summary?.currentBillingMonth)
  const maintPaidThisMonth = Boolean(summary?.maintenancePaidThisMonth ?? project?.maintenancePaidThisMonth)
  const maintStatus = summary?.maintenanceStatus || project?.maintenanceStatus || (maintEnabled ? 'DUE' : 'DISABLED')

  const halfRemaining = Number((remaining / 2).toFixed(2))
  let selectedProjectAmt = 0
  if (payProjectSelected && remaining > 0) {
    if (payOption === 'FULL') {
      selectedProjectAmt = remaining
    } else if (payOption === 'HALF') {
      selectedProjectAmt = halfRemaining
    } else if (payOption === 'CUSTOM') {
      selectedProjectAmt = Number(customAmount) || 0
    }
  }
  const selectedMaintAmt = (payMaintenanceSelected && maintEnabled && maintDue > 0) ? maintDue : 0
  const activePayAmount = Number((selectedProjectAmt + selectedMaintAmt).toFixed(2))
  const projectAmtInvalid = payProjectSelected && remaining > 0 && (selectedProjectAmt < 1 || selectedProjectAmt > remaining)
  const hasAnyPayableDue = remaining > 0 || (maintEnabled && maintDue > 0)

  async function handleInitiatePayment(e) {
    if (e) e.preventDefault()

    const includeProject = Boolean(payProjectSelected && remaining > 0)
    const includeMaintenance = Boolean(payMaintenanceSelected && maintEnabled && maintDue > 0)

    if (!includeProject && !includeMaintenance) {
      setPayError('Please select Project Payment or Monthly Maintenance using the checkboxes below.')
      return
    }
    if (includeProject) {
      if (!selectedProjectAmt || selectedProjectAmt < 1) {
        setPayError('Please enter a project payment amount of at least ₹1.')
        return
      }
      if (selectedProjectAmt > remaining) {
        setPayError(`Project payment amount cannot exceed remaining balance of ${money(remaining)}.`)
        return
      }
    }
    if (activePayAmount < 1) {
      setPayError('Total checkout amount must be at least ₹1.')
      return
    }

    setBusy(true)
    setPayError('')
    setSuccessInfo(null)

    try {
      // 1. Create Cashfree order on backend
      const returnUrl = window.location.protocol === 'https:'
        ? `${window.location.origin}/projects/${projectId}/payments?order_id={order_id}`
        : undefined
      const order = await api.post(`/projects/${projectId}/payments/cashfree/order`, {
        amount: activePayAmount,
        includeProject,
        ...(includeProject ? { projectAmount: Number(selectedProjectAmt.toFixed(2)) } : {}),
        includeMaintenance,
        notes: `Payment for project: ${project?.projectName || summary?.projectName || projectId}`,
        ...(returnUrl ? { returnUrl } : {})
      })

      // 2. Launch Cashfree Checkout Modal (or Sandbox simulator if placeholder keys)
      await launchCashfreeCheckout({
        order,
        onSuccess: async (verifyData) => {
          try {
            // 3. Verify payment status on backend & record successful payment
            const verifiedPayment = await api.post(`/projects/${projectId}/payments/cashfree/verify`, verifyData)
            setCustomAmount('')
            setPayOption('FULL')
            setPayError('')
            setSuccessInfo({
              paymentId: verifiedPayment.transactionId || verifyData.paymentId || order.orderId,
              amount: verifiedPayment.amount,
              receiptUrl: verifiedPayment.receiptUrl
            })
            toast(`Payment of ${money(verifiedPayment.amount)} verified and recorded successfully via Cashfree!`)
            setPage(0)
            await load({ silent: true, targetPage: 0 })
            if (onProjectUpdated) await onProjectUpdated()
          } catch (err) {
            setPayError(err.message || 'Payment verification failed.')
            toast('Payment verification failed.')
            await load({ silent: true })
          } finally {
            setBusy(false)
          }
        },
        onFailure: async (errMsg) => {
          const reason = errMsg || 'Payment was cancelled or aborted.'
          await api.post(`/projects/${projectId}/payments/cashfree/abort`, {
            orderId: order.orderId,
            reason
          }).catch(() => null)
          setPayError('Payment was cancelled or aborted. No amount was charged — you can retry whenever ready.')
          toast('Payment cancelled.')
          await load({ silent: true })
          setBusy(false)
        },
        onDismiss: async () => {
          await api.post(`/projects/${projectId}/payments/cashfree/abort`, {
            orderId: order.orderId,
            reason: 'Checkout closed by user'
          }).catch(() => null)
          setPayError('Checkout window was closed before completing payment. You can try again anytime.')
          await load({ silent: true })
          setBusy(false)
        }
      })
    } catch (e) {
      setPayError(e.message || 'Could not initiate Cashfree order.')
      setBusy(false)
    }
  }

  // ── VIEW 1: PROJECT PICKER (When on standalone /payments with multiple projects) ──
  if (!projectId) {
    return (
      <div className="page-stack">
        <PageHeader
          eyebrow={isAdmin ? "FINANCIAL OVERSIGHT" : "PROJECT FINANCIALS"}
          title={isAdmin ? "Client Billing & Invoices" : "Payments & Invoices"}
          subtitle={
            isAdmin
              ? "Review client project billing summaries, collection status, and verified transaction receipts."
              : "Select a project below to review its billing summary, make online payments, and download receipts."
          }
        />

        {error && <ErrorState message={error} onRetry={loadProjects} />}

        {loading ? (
          <LoadingState label={isAdmin ? "Loading client project finances…" : "Loading your project finances…"} />
        ) : projects.length ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            {projects.map((p) => {
              const targetUrl = isAdmin ? `/admin/projects/${p.projectId}/payments` : `/projects/${p.projectId}/payments`
              return (
                <Link
                  key={p.projectId}
                  to={targetUrl}
                  style={{
                    background: '#fff',
                    border: '1px solid var(--line)',
                    borderRadius: 'var(--radius-md)',
                    padding: '20px',
                    textDecoration: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: 'var(--shadow)',
                    transition: 'transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#0082f9'
                    e.currentTarget.style.transform = 'translateY(-2px)'
                    e.currentTarget.style.boxShadow = 'var(--shadow-md)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--line)'
                    e.currentTarget.style.transform = 'none'
                    e.currentTarget.style.boxShadow = 'var(--shadow)'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#0082f9' }}>
                        {p.serviceName || 'PROJECT'}
                      </span>
                      <StatusBadge status={p.projectStatus} />
                    </div>
                    <h3 style={{ fontSize: '17px', margin: '0 0 6px', color: 'var(--text)' }}>
                      {p.projectName}
                    </h3>
                    {p.companyName && (
                      <span style={{ fontSize: '12.5px', color: '#64748b' }}>Client: {p.companyName}</span>
                    )}
                  </div>

                  <div style={{ borderTop: '1px solid var(--line)', marginTop: '16px', paddingTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <small style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                        Budget ({p.paidPercent ?? 0}% paid)
                      </small>
                      <b style={{ fontSize: '15px', color: 'var(--text)' }}>{money(p.totalAmount)}</b>
                      {p.maintenanceEnabled && (
                        <small style={{ display: 'block', fontSize: '11px', color: p.totalMaintenanceDue > 0 ? '#d97706' : '#16a34a' }}>
                          {p.totalMaintenanceDue > 0
                            ? `Maint due: ${money(p.totalMaintenanceDue)}`
                            : `Maint paid (${p.currentBillingMonthLabel || 'Current'})`}
                        </small>
                      )}
                    </div>
                    <span
                      className={`button button-small ${isAdmin ? 'button-outline' : 'button-primary'}`}
                      style={{ pointerEvents: 'none', fontSize: '12px', padding: '6px 14px' }}
                    >
                      {isAdmin ? 'View Financials →' : 'View & Pay →'}
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          !error && (
            <EmptyState
              icon={CreditCard}
              title="No projects available"
              description={isAdmin ? "Project billing will appear here as client projects are created." : "Payments are linked directly to your active client projects."}
              action={
                <Link className="button button-primary" to={isAdmin ? '/admin/projects' : '/projects'}>
                  View projects
                </Link>
              }
            />
          )
        )}
      </div>
    )
  }

  // ── VIEW 2: PROJECT PAYMENTS DASHBOARD (Clean, intuitive & simple) ──
  return (
    <div className={embedded ? 'embedded-page' : 'page-stack'}>
      {/* Standalone Header (Back button + Page title) */}
      {!embedded && (
        <>
          <Link className="back-link" to={isAdmin ? `/admin/projects/${projectId}` : `/projects/${projectId}`}>
            <ArrowLeft size={15} /> Back to {project?.projectName || 'Project'}
          </Link>
          <PageHeader
            eyebrow={isAdmin ? "FINANCIAL OVERSIGHT" : "PROJECT BILLING & INVOICES"}
            title={isAdmin ? `Financials — ${project?.projectName || 'Project'}` : `Payments — ${project?.projectName || 'Project'}`}
            subtitle={
              isAdmin
                ? "Review client billing summary, collection progress, and verified Cashfree receipts."
                : "Secure payments powered by Cashfree Payments with instant verification and automated receipts."
            }
          />
        </>
      )}

      {/* Embedded Tab Header */}
      {embedded && (
        <div style={{ marginBottom: '18px' }}>
          <h2 style={{ fontSize: '19px', fontWeight: 700, margin: '0 0 4px', color: 'var(--text)' }}>
            {isAdmin ? 'Project Billing & Financials' : 'Payments & Invoices'}
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
            {isAdmin
              ? "Review project financial summary, collection status, and verified transaction receipts."
              : "Review project balance, make fast secure payments via Cashfree, and download receipts."}
          </p>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={load} />}

      {/* Success Notification Banner */}
      {successInfo && (
        <div
          className="notice-strip"
          style={{
            background: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: 'var(--radius-sm)',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '16px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CheckCircle2 size={22} style={{ color: '#16a34a', flexShrink: 0 }} />
            <div>
              <b style={{ color: '#15803d', fontSize: '14px' }}>Payment Successful & Verified!</b>
              <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: '#166534' }}>
                Transaction ID: <code>{successInfo.paymentId}</code> · Amount: <b>{money(successInfo.amount)}</b> recorded.
              </p>
            </div>
          </div>
          {successInfo.receiptUrl && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.download(successInfo.receiptUrl, `Receipt-${successInfo.paymentId}.pdf`)
                } catch (err) {
                  toast(err.message || 'Could not download receipt.')
                }
              }}
              className="button button-small"
              style={{
                background: '#16a34a',
                color: '#fff',
                border: 'none',
                fontWeight: 600,
                fontSize: '12px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer'
              }}
            >
              <Download size={13} /> Download Receipt
            </button>
          )}
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading payment details…" />
      ) : (
        <>
          {/* ══════════════════════════════════════════════════════════
              UNIFIED 2-COLUMN BILLING & PAYMENT HUB
              ══════════════════════════════════════════════════════════ */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '18px',
              alignItems: 'stretch',
              marginBottom: '22px'
            }}
          >
            {/* ── LEFT COLUMN: BALANCE & FINANCIAL PROGRESS ── */}
            <section
              className="surface-card"
              style={{
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                border: '1px solid var(--line)',
                borderRadius: 'var(--radius-md)'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.07em', color: '#64748b', textTransform: 'uppercase' }}>
                    Project Balance
                  </span>
                  <span className={`status-badge ${remaining > 0 ? 'tone-warning' : 'tone-success'}`}>
                    <i /> {remaining > 0 ? 'Payment Pending' : 'Fully Settled'}
                  </span>
                </div>

                <div style={{ margin: '6px 0 16px' }}>
                  <span style={{ fontSize: '12.5px', color: '#64748b', display: 'block', marginBottom: '3px' }}>
                    Outstanding Balance Due
                  </span>
                  <b style={{ fontSize: '32px', fontWeight: 800, color: remaining > 0 ? '#b45309' : '#16a34a', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                    {money(remaining)}
                  </b>
                </div>

                {/* Visual Progress Bar */}
                <div style={{ background: '#f1f5f9', borderRadius: '999px', height: '10px', overflow: 'hidden', margin: '16px 0 6px' }}>
                  <div
                    style={{
                      width: `${paidPercent}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #0082f9, #16a34a)',
                      borderRadius: '999px',
                      transition: 'width 0.4s ease'
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748b', marginBottom: '18px' }}>
                  <span><b>{paidPercent}%</b> paid ({money(paidCost)})</span>
                  <span>Total {money(totalCost)}</span>
                </div>

                {/* Line Item Breakdown */}
                <div style={{ borderTop: '1px solid var(--line)', paddingTop: '14px', display: 'grid', gap: '8px', fontSize: '13px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Total Project Budget:</span>
                    <b style={{ color: 'var(--text)' }}>{money(totalCost)}</b>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Paid & Verified ({paidPercent}%):</span>
                    <b style={{ color: '#16a34a' }}>{money(paidCost)}</b>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed var(--line)', paddingTop: '8px', marginTop: '2px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text)' }}>Remaining Build Due:</span>
                    <b style={{ color: remaining > 0 ? '#d97706' : '#16a34a', fontSize: '14px' }}>{money(remaining)}</b>
                  </div>
                </div>

                {/* Monthly Maintenance Status Block (Independent of Project Budget) */}
                {maintEnabled && (
                  <div
                    style={{
                      marginTop: '16px',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: maintDue > 0 ? '#fffbeb' : '#f0fdf4',
                      border: `1px solid ${maintDue > 0 ? '#fde68a' : '#bbf7d0'}`,
                      display: 'grid',
                      gap: '5px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: maintDue > 0 ? '#92400e' : '#166534' }}>
                        Monthly Maintenance ({money(maintFee)}/mo)
                      </span>
                      <StatusBadge status={maintStatus} />
                    </div>
                    {maintDue > 0 ? (
                      <>
                        <div style={{ fontSize: '12.5px', color: '#78350f' }}>
                          Total Maintenance Due: <b>{money(maintDue)}</b> ({unpaidMaintMonths.length} month{unpaidMaintMonths.length > 1 ? 's' : ''})
                        </div>
                        <small style={{ fontSize: '11.5px', color: '#92400e' }}>
                          {overdueMaintMonths.length > 0
                            ? `Includes overdue (${overdueMaintMonths.map(formatMonth).join(', ')}) + ${maintMonthLabel}`
                            : `Due for ${maintMonthLabel}`}
                        </small>
                      </>
                    ) : (
                      <div style={{ fontSize: '12px', color: '#166534' }}>
                        Paid for <b>{maintMonthLabel}</b> ✓ · Next billing cycle starts {formatDate(summary?.nextMaintenanceDueDate)}.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Trust Footer */}
              <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: '9px' }}>
                <ShieldCheck size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
                <span style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.4 }}>
                  Verified gateway processing. Downloadable GST invoice generated immediately upon payment.
                </span>
              </div>
            </section>

            {/* ── RIGHT COLUMN: FAST 1-CLICK PAY BOX (CLIENT ONLY) ── */}
            {!isAdmin && (
              hasAnyPayableDue ? (
                <section
                  className="surface-card"
                  style={{
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    border: '1.5px solid rgba(0, 130, 249, 0.25)',
                    borderRadius: 'var(--radius-md)',
                    background: '#ffffff'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                        Make a Payment
                      </h2>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '4px',
                          background: 'rgba(0, 130, 249, 0.1)',
                          color: '#0082f9'
                        }}
                      >
                        ⚡ CASHFREE GATEWAY
                      </span>
                    </div>
                    <p style={{ fontSize: '12.5px', color: '#64748b', margin: '0 0 14px', lineHeight: 1.45 }}>
                      Select Project Budget, Monthly Maintenance, or both using the checkboxes below.
                    </p>

                    {payError && (
                      <div
                        className="inline-error"
                        role="alert"
                        style={{
                          marginBottom: '14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px'
                        }}
                      >
                        <span>{payError}</span>
                        <button
                          type="button"
                          onClick={() => setPayError('')}
                          aria-label="Dismiss payment message"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'inherit',
                            cursor: 'pointer',
                            fontWeight: 700,
                            fontSize: '14px',
                            lineHeight: 1
                          }}
                        >
                          ×
                        </button>
                      </div>
                    )}

                    {/* Checkbox 1: Project Build Budget */}
                    <div
                      style={{
                        border: payProjectSelected && remaining > 0 ? '1.5px solid #0082f9' : '1px solid var(--line)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '12px 14px',
                        marginBottom: '12px',
                        background: remaining <= 0 ? '#f8fafc' : (payProjectSelected ? 'rgba(0, 130, 249, 0.03)' : '#fff')
                      }}
                    >
                      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: remaining > 0 ? 'pointer' : 'default', gap: '8px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '13.5px', color: 'var(--text)' }}>
                          <input
                            type="checkbox"
                            disabled={remaining <= 0}
                            checked={payProjectSelected && remaining > 0}
                            onChange={(e) => {
                              setPayProjectSelected(e.target.checked)
                              setPayError('')
                            }}
                          />
                          Project Build Payment
                        </span>
                        <b style={{ fontSize: '13px', color: remaining > 0 ? '#0082f9' : '#16a34a' }}>
                          {remaining > 0 ? `${money(remaining)} remaining` : 'Settled ✓'}
                        </b>
                      </label>

                      {remaining > 0 && payProjectSelected && (
                        <div style={{ marginTop: '12px' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: remaining >= 2000 ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)', gap: '8px', marginBottom: payOption === 'CUSTOM' ? '12px' : 0 }}>
                            <button
                              type="button"
                              onClick={() => {
                                setPayOption('FULL')
                                setCustomAmount('')
                                setPayError('')
                              }}
                              style={{
                                padding: '9px 8px',
                                borderRadius: 'var(--radius-sm)',
                                border: payOption === 'FULL' ? '2px solid #0082f9' : '1px solid var(--line)',
                                background: payOption === 'FULL' ? 'rgba(0, 130, 249, 0.08)' : '#fff',
                                color: payOption === 'FULL' ? '#0082f9' : 'var(--text)',
                                fontWeight: 700,
                                fontSize: '12px',
                                cursor: 'pointer',
                                textAlign: 'center'
                              }}
                            >
                              <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 500, marginBottom: '2px' }}>
                                Full Due
                              </span>
                              {money(remaining)}
                            </button>

                            {remaining >= 2000 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayOption('HALF')
                                  setCustomAmount('')
                                  setPayError('')
                                }}
                                style={{
                                  padding: '9px 8px',
                                  borderRadius: 'var(--radius-sm)',
                                  border: payOption === 'HALF' ? '2px solid #0082f9' : '1px solid var(--line)',
                                  background: payOption === 'HALF' ? 'rgba(0, 130, 249, 0.08)' : '#fff',
                                  color: payOption === 'HALF' ? '#0082f9' : 'var(--text)',
                                  fontWeight: 700,
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                  textAlign: 'center'
                                }}
                              >
                                <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 500, marginBottom: '2px' }}>
                                  50% Due
                                </span>
                                {money(halfRemaining)}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setPayOption('CUSTOM')
                                setPayError('')
                              }}
                              style={{
                                padding: '9px 8px',
                                borderRadius: 'var(--radius-sm)',
                                border: payOption === 'CUSTOM' ? '2px solid #0082f9' : '1px solid var(--line)',
                                background: payOption === 'CUSTOM' ? 'rgba(0, 130, 249, 0.08)' : '#fff',
                                color: payOption === 'CUSTOM' ? '#0082f9' : 'var(--text)',
                                fontWeight: 700,
                                fontSize: '12px',
                                cursor: 'pointer',
                                textAlign: 'center'
                              }}
                            >
                              <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 500, marginBottom: '2px' }}>
                                Custom
                              </span>
                              Other Amount
                            </button>
                          </div>

                          {payOption === 'CUSTOM' && (
                            <div>
                              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: '6px' }}>
                                Enter Custom Project Amount (₹):
                              </label>
                              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                <span style={{ position: 'absolute', left: '12px', fontWeight: 700, color: '#64748b', fontSize: '15px' }}>
                                  ₹
                                </span>
                                <input
                                  type="number"
                                  min="1"
                                  max={remaining}
                                  step="0.01"
                                  value={customAmount}
                                  onChange={(e) => setCustomAmount(e.target.value)}
                                  placeholder={`e.g. ${Math.min(remaining, 10000)}`}
                                  style={{
                                    width: '100%',
                                    padding: '9px 12px 9px 28px',
                                    fontSize: '15px',
                                    fontWeight: 700,
                                    borderRadius: 'var(--radius-sm)',
                                    border: '1px solid var(--line)',
                                    background: '#fff',
                                    color: 'var(--text)'
                                  }}
                                />
                              </div>
                              <small style={{ color: '#64748b', fontSize: '11.5px', marginTop: '4px', display: 'block' }}>
                                Enter any project amount between ₹1 and {money(remaining)}.
                              </small>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Checkbox 2: Monthly Maintenance Fee (Separate & Carries Overdue Months) */}
                    {maintEnabled && (
                      <div
                        style={{
                          border: payMaintenanceSelected && maintDue > 0 ? '1.5px solid #d97706' : '1px solid var(--line)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '12px 14px',
                          marginBottom: '14px',
                          background: maintDue <= 0 ? '#f0fdf4' : (payMaintenanceSelected ? '#fffbeb' : '#fff')
                        }}
                      >
                        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: maintDue > 0 ? 'pointer' : 'default', gap: '8px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '13.5px', color: 'var(--text)' }}>
                            <input
                              type="checkbox"
                              disabled={maintDue <= 0}
                              checked={payMaintenanceSelected && maintDue > 0}
                              onChange={(e) => {
                                setPayMaintenanceSelected(e.target.checked)
                                setPayError('')
                              }}
                            />
                            Monthly Maintenance Fee
                          </span>
                          <b style={{ fontSize: '13px', color: maintDue > 0 ? '#b45309' : '#16a34a' }}>
                            {maintDue > 0 ? money(maintDue) : `Paid (${maintMonthLabel}) ✓`}
                          </b>
                        </label>

                        <small style={{ display: 'block', fontSize: '11.5px', color: maintDue > 0 ? '#92400e' : '#166534', marginTop: '5px', paddingLeft: '22px' }}>
                          {maintDue > 0
                            ? `Covers: ${unpaidMaintMonths.map(formatMonth).join(', ')} (${unpaidMaintMonths.length} × ${money(maintFee)})`
                            : `Current month settled. Refreshes automatically next month.`}
                        </small>
                      </div>
                    )}

                    {/* Combined Checkout Summary */}
                    {activePayAmount > 0 && (
                      <div style={{ fontSize: '12.5px', color: '#475569', background: '#f8fafc', border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)', padding: '9px 12px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>
                          Total Payable
                          {selectedProjectAmt > 0 && selectedMaintAmt > 0 ? ' (Project + Maintenance)' : ''}
                        </span>
                        <b style={{ color: 'var(--text)', fontSize: '14px' }}>{money(activePayAmount)}</b>
                      </div>
                    )}

                    {/* Big Reassuring Pay Button */}
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={busy || activePayAmount < 1 || projectAmtInvalid}
                      onClick={handleInitiatePayment}
                      style={{
                        width: '100%',
                        height: '46px',
                        fontSize: '15px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        boxShadow: '0 4px 14px rgba(0, 130, 249, 0.3)',
                        cursor: busy ? 'not-allowed' : 'pointer'
                      }}
                    >
                      <Lock size={16} />
                      {busy ? 'Initiating Gateway…' : `Pay ${money(activePayAmount)} Securely`}
                    </button>
                  </div>

                  {/* Accepted Payment Methods */}
                  <div style={{ marginTop: '18px', paddingTop: '12px', borderTop: '1px solid var(--line)', textAlign: 'center' }}>
                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                      Accepted: <b>UPI</b> (Google Pay, PhonePe, Paytm) · <b>Cards</b> · <b>Net Banking</b>
                    </span>
                  </div>
                </section>
              ) : (
                /* Fully Settled Celebration Card */
                <section
                  className="surface-card"
                  style={{
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    background: '#f0fdf4',
                    border: '1.5px solid #86efac',
                    borderRadius: 'var(--radius-md)'
                  }}
                >
                  <CheckCircle2 size={46} style={{ color: '#16a34a', marginBottom: '12px' }} />
                  <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#15803d', margin: '0 0 6px' }}>
                    All Project & Maintenance Dues Settled
                  </h3>
                  <p style={{ fontSize: '13px', color: '#166534', margin: 0, maxWidth: '300px', lineHeight: 1.5 }}>
                    {maintEnabled && maintPaidThisMonth
                      ? `Build budget is settled and maintenance is paid for ${maintMonthLabel}. Next maintenance fee opens automatically next month.`
                      : 'All invoices and project milestones have been settled in full. No payment is pending!'}
                  </p>
                </section>
              )
            )}

            {/* ── ADMIN OVERSIGHT CARD (ADMIN VIEW ONLY) ── */}
            {isAdmin && (
              <section
                className="surface-card"
                style={{
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius-md)',
                  background: '#f8fafc'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                      Client Billing Oversight
                    </h3>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: '4px',
                        background: '#e2e8f0',
                        color: '#475569'
                      }}
                    >
                      VIEW ONLY
                    </span>
                  </div>
                  <p style={{ fontSize: '12.5px', color: '#64748b', margin: '0 0 16px', lineHeight: 1.5 }}>
                    Payments are initiated directly by clients via the integrated Cashfree gateway. Admins have view-only access to track collections and audit receipts.
                  </p>

                  <div style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)', padding: '14px', display: 'grid', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                      <span style={{ color: '#64748b' }}>Client Account:</span>
                      <b>{project?.companyName || project?.clientName || 'Assigned Client'}</b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                      <span style={{ color: '#64748b' }}>Total Contract Budget:</span>
                      <b style={{ color: 'var(--text)' }}>{money(totalCost)}</b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                      <span style={{ color: '#64748b' }}>Amount Collected:</span>
                      <b style={{ color: '#16a34a' }}>{money(paidCost)} ({paidPercent}%)</b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', borderTop: '1px dashed var(--line)', paddingTop: '8px', marginTop: '2px' }}>
                      <span style={{ color: '#64748b', fontWeight: 600 }}>Outstanding Build Due:</span>
                      <b style={{ color: remaining > 0 ? '#d97706' : '#16a34a', fontSize: '14px' }}>
                        {remaining > 0 ? money(remaining) : '100% Fully Settled'}
                      </b>
                    </div>
                    {maintEnabled && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', borderTop: '1px dashed var(--line)', paddingTop: '8px', marginTop: '2px' }}>
                        <span style={{ color: '#64748b', fontWeight: 600 }}>Maintenance ({money(maintFee)}/mo):</span>
                        <b style={{ color: maintDue > 0 ? '#d97706' : '#16a34a', fontSize: '13px' }}>
                          {maintDue > 0 ? `${money(maintDue)} due (${unpaidMaintMonths.length} mo)` : `Paid (${maintMonthLabel}) ✓`}
                        </b>
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Payment gateway is locked to client portal sessions.
                  </span>
                </div>
              </section>
            )}
          </div>

          {/* ══════════════════════════════════════════════════════════
              PAYMENT RECEIPTS & TRANSACTION HISTORY (CLEAN TABLE)
              ══════════════════════════════════════════════════════════ */}
          <section
            className="surface-card"
            style={{
              padding: '20px 22px',
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-md)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 3px', color: 'var(--text)' }}>
                  Payment History & Receipts
                </h3>
                <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>
                  Verified Cashfree transaction records and official downloadable invoices.
                </p>
              </div>

              {(summary?.totalPayments ?? summary?.payments?.length) ? (
                <span className="status-badge tone-info" style={{ fontSize: '11.5px' }}>
                  <i /> {summary.totalPayments ?? summary.payments.length} payment{(summary.totalPayments ?? summary.payments.length) === 1 ? '' : 's'} recorded
                </span>
              ) : null}
            </div>

            {summary?.payments?.length ? (
              <>
              <div className="table-wrap" style={{ opacity: tableBusy ? 0.55 : 1, transition: 'opacity 0.15s ease' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>PAYMENT DATE</th>
                      <th>CATEGORY</th>
                      <th>AMOUNT</th>
                      <th>METHOD</th>
                      <th>STATUS</th>
                      <th>TRANSACTION REF</th>
                      <th style={{ textAlign: 'right' }}>RECEIPT / INVOICE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.payments.map((p) => (
                      <tr key={p.paymentId}>
                        <td style={{ fontSize: '13px', color: 'var(--text)' }}>
                          {formatDate(p.paymentDate)}
                        </td>
                        <td>
                          <span className="status-badge tone-progress" style={{ fontSize: '11px' }}>
                            {p.paymentType || 'PROJECT'}
                          </span>
                          {p.maintenanceMonths && (
                            <small style={{ display: 'block', fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                              {p.maintenanceMonths.split(',').map(formatMonth).join(', ')}
                            </small>
                          )}
                        </td>
                        <td>
                          <b style={{ fontSize: '14px', color: '#16a34a' }}>{money(p.amount)}</b>
                        </td>
                        <td>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              background: 'rgba(0, 130, 249, 0.08)',
                              color: '#0082f9',
                              padding: '2px 8px',
                              borderRadius: '4px'
                            }}
                          >
                            <Zap size={11} /> {p.paymentMethod || 'CASHFREE'}
                          </span>
                        </td>
                        <td>
                          <StatusBadge status={p.paymentStatus} />
                        </td>
                        <td>
                          <code style={{ fontSize: '11.5px', color: '#475569', background: '#f8fafc', padding: '2px 6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                            {p.transactionId || p.orderId || `TXN-${p.paymentId}`}
                          </code>
                        </td>
                        <td style={{ textAlign: 'right' }}>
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
                              className="button button-small button-outline"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', padding: '4px 10px', cursor: 'pointer' }}
                            >
                              <Download size={12} /> Receipt
                            </button>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#94a3b8' }}>—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={summary.page ?? page}
                totalPages={summary.totalPages ?? 1}
                totalItems={summary.totalPayments ?? summary.payments.length}
                pageSize={summary.size ?? 10}
                loading={tableBusy}
                onPageChange={(nextPage) => {
                  setPage(nextPage)
                  load({ targetPage: nextPage, tableOnly: true })
                }}
              />
              </>
            ) : (
              <EmptyState
                icon={Receipt}
                title="No payments recorded yet"
                description={
                  isAdmin
                    ? "No payments have been received for this project yet. Recorded transactions and downloadable receipts will appear here."
                    : "When you make a payment, your verified transaction details and downloadable receipts will appear here."
                }
              />
            )}
          </section>
        </>
      )}
    </div>
  )
}
