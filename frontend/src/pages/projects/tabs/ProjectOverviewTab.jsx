import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  FolderKanban,
  Headphones,
  Lock,
  Mail,
  Milestone,
  Phone,
  Rocket,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../../services/api'
import { useAuth } from '../../../context/AuthContext'
import { useToast } from '../../../context/ToastContext'
import { formatDate, formatMonth, initials, money } from '../../../utils/formatters'
import ProjectProgressBar from '../../../components/ui/ProjectProgressBar'
import { launchCashfreeCheckout } from '../../../utils/cashfree'

export default function ProjectOverviewTab({ project, onProjectUpdated }) {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [payments, setPayments] = useState(null)
  const [paying, setPaying] = useState(false)
  const toast = useToast()

  async function loadPayments() {
    try {
      const data = await api.get(`/projects/${project.projectId}/payments`)
      setPayments(data)
    } catch {
      // Ignore if error
    }
  }

  useEffect(() => {
    if (project?.projectId) {
      loadPayments()
    }
  }, [project?.projectId])

  const remaining = payments?.remainingAmount ?? project.remainingAmount ?? project.totalAmount
  const paid = payments?.paidAmount ?? project.paidAmount ?? 0
  const paidPercent = payments?.paidPercent ?? project.paidPercent ?? (Number(project.totalAmount || 0) === 0 ? 100 : 0)
  const maintEnabled = Boolean(payments?.maintenanceEnabled ?? project.maintenanceEnabled)
  const maintFee = Number(payments?.monthlyMaintenanceFee ?? project.monthlyMaintenanceFee ?? 0)
  const maintDue = Number(payments?.totalMaintenanceDue ?? project.totalMaintenanceDue ?? 0)
  const maintMonths = payments?.unpaidMaintenanceMonths ?? project.unpaidMaintenanceMonths ?? []
  const maintLabel = payments?.currentBillingMonthLabel ?? project.currentBillingMonthLabel ?? ''

  async function handleQuickPay() {
    if (!remaining || remaining <= 0) return
    setPaying(true)
    try {
      const returnUrl = window.location.protocol === 'https:'
        ? `${window.location.origin}/projects/${project.projectId}/payments?order_id={order_id}`
        : undefined
      const order = await api.post(`/projects/${project.projectId}/payments/cashfree/order`, {
        amount: Number(remaining),
        notes: `Full balance payment for ${project.projectName}`,
        ...(returnUrl ? { returnUrl } : {})
      })

      await launchCashfreeCheckout({
        order,
        onSuccess: async (verifyData) => {
          try {
            const verified = await api.post(`/projects/${project.projectId}/payments/cashfree/verify`, verifyData)
            toast(`Payment of ${money(verified.amount)} completed successfully via Cashfree!`)
            await loadPayments()
            if (onProjectUpdated) await onProjectUpdated()
          } catch (err) {
            toast('Payment verification failed: ' + err.message)
          } finally {
            setPaying(false)
          }
        },
        onFailure: async (err) => {
          await api.post(`/projects/${project.projectId}/payments/cashfree/abort`, {
            orderId: order.orderId,
            reason: err || 'Payment cancelled'
          }).catch(() => null)
          toast(err || 'Payment cancelled.')
          setPaying(false)
        },
        onDismiss: async () => {
          await api.post(`/projects/${project.projectId}/payments/cashfree/abort`, {
            orderId: order.orderId,
            reason: 'Checkout closed by user'
          }).catch(() => null)
          setPaying(false)
        }
      })
    } catch (e) {
      toast('Could not initiate Cashfree checkout: ' + e.message)
      setPaying(false)
    }
  }

  // Calculate launch countdown
  const targetLaunch = project.targetLaunchDate || project.estimatedDeadline
  let daysToLaunch = null
  let launchBadgeText = 'On Track'
  let launchBadgeClass = 'tone-success'

  if (targetLaunch) {
    try {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const due = new Date(targetLaunch)
      due.setHours(0, 0, 0, 0)
      daysToLaunch = Math.round((due - today) / (1000 * 60 * 60 * 24))

      if (project.progressPercentage === 100) {
        launchBadgeText = 'Launched & Delivered'
        launchBadgeClass = 'tone-success'
      } else if (daysToLaunch < 0) {
        launchBadgeText = `${Math.abs(daysToLaunch)}d Past Target`
        launchBadgeClass = 'tone-failed'
      } else if (daysToLaunch === 0) {
        launchBadgeText = 'Launching Today'
        launchBadgeClass = 'tone-active'
      } else {
        launchBadgeText = `${daysToLaunch} Days to Launch`
        launchBadgeClass = daysToLaunch <= 7 ? 'tone-active' : 'tone-success'
      }
    } catch {
      // fallback
    }
  }

  const pmName = project.projectManagerName || 'Scaalable Delivery Lead'
  const pmRole = project.projectManagerRole || 'Technical Project Manager'
  const pmEmail = project.projectManagerEmail || 'delivery@scaalable.com'
  const pmPhone = project.projectManagerPhone || '+91 98765 43210'

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* ── Delivery & Launch Hero Strip ── */}
      <section
        style={{
          background: 'linear-gradient(135deg, rgba(0, 130, 249, 0.08) 0%, rgba(99, 102, 241, 0.08) 100%)',
          border: '1px solid rgba(0, 130, 249, 0.2)',
          borderRadius: 'var(--radius)',
          padding: '18px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: '#0082f9',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0
            }}
          >
            <Rocket size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.5px', color: '#0082f9' }}>
                TARGET LAUNCH & DELIVERY
              </span>
              <span className={`status-badge ${launchBadgeClass}`}>
                <i /> {launchBadgeText}
              </span>
            </div>
            <h3 style={{ margin: '3px 0 0', fontSize: '18px', color: 'var(--text)' }}>
              {targetLaunch ? formatDate(targetLaunch) : 'Target Launch Scheduled'}
            </h3>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Link
            to={`/projects/${project.projectId}/milestones`}
            className="button button-outline button-small"
            style={{ background: '#fff' }}
          >
            <Milestone size={14} /> View Milestones & Analytics
          </Link>
          <Link
            to={`/projects/${project.projectId}/requests`}
            className="button button-primary button-small"
          >
            Feedback & Changes
          </Link>
        </div>
      </section>

      {/* ── Project Progress & Completion Details ── */}
      <ProjectProgressBar
        percentage={project.progressPercentage}
        status={project.projectStatus}
        deadline={project.estimatedDeadline}
        completedDetails={project.completedDetails}
        showDetails={true}
        projectName={project.projectName}
        projectId={project.projectId}
      />

      <div className="project-tab-grid">
        {/* Left Column: Scope & Timeline */}
        <section className="surface-card">
          <div className="card-heading">
            <div>
              <h2>Project Scope & Specifications</h2>
              <p>Key scope boundaries and timeline tracking.</p>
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
              <dt>Project Scope</dt>
              <dd style={{ whiteSpace: 'pre-wrap' }}>
                {project.scopeSummary || project.description || 'Full-cycle solution architecture, development, QA and live deployment.'}
              </dd>
            </div>
            <div>
              <dt>Kickoff Date</dt>
              <dd>{project.startDate ? formatDate(project.startDate) : formatDate(project.createdAt)}</dd>
            </div>
            <div>
              <dt>Target Delivery</dt>
              <dd>
                <b>
                  {targetLaunch ? formatDate(targetLaunch) : 'Active sprint schedule'}
                </b>
              </dd>
            </div>
          </dl>

          {/* WhatsApp Bypass Assurance */}
          <div
            style={{
              marginTop: '16px',
              padding: '12px 14px',
              background: 'rgba(22, 163, 74, 0.05)',
              border: '1px solid rgba(22, 163, 74, 0.18)',
              borderRadius: 'var(--radius-sm)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}
          >
            <CheckCircle2 size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
            <span style={{ fontSize: '12.5px', color: '#15803d', lineHeight: 1.4 }}>
              <b>Real-time Transparency:</b> This portal is continuously updated by the engineering team. Every milestone, document, and payment is synchronized here automatically.
            </span>
          </div>
        </section>

        {/* Right Column: Assigned PM & Financials */}
        <div style={{ display: 'grid', gap: '18px' }}>
          {/* Assigned Project Manager Card */}
          <section className="surface-card">
            <div className="card-heading">
              <div>
                <h2>Assigned Project Manager</h2>
                <p>Your dedicated point of contact for this project.</p>
              </div>
              <UserCheck size={18} style={{ color: '#0082f9' }} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '12px 0 16px' }}>
              <div
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #0082f9, #2563eb)',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '16px',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0
                }}
              >
                {initials(pmName)}
              </div>

              <div>
                <b style={{ fontSize: '15px', color: 'var(--text)', display: 'block' }}>{pmName}</b>
                <span style={{ fontSize: '12px', color: '#0082f9', fontWeight: 600 }}>{pmRole}</span>
              </div>
            </div>

            <dl className="details-list" style={{ borderTop: '1px solid var(--line)', paddingTop: '12px' }}>
              <div>
                <dt>Email</dt>
                <dd>
                  <a
                    href={`mailto:${pmEmail}`}
                    style={{ color: '#0082f9', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Mail size={13} /> {pmEmail}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Phone / WhatsApp</dt>
                <dd>
                  <a
                    href={`tel:${pmPhone}`}
                    style={{ color: 'var(--text)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Phone size={13} /> {pmPhone}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Response Guarantee</dt>
                <dd>
                  <span style={{ color: '#16a34a', fontWeight: 600, fontSize: '12px' }}>
                    Within 2 hours in portal
                  </span>
                </dd>
              </div>
            </dl>

            <Link
              to={`/projects/${project.projectId}/requests`}
              className="button button-outline button-small"
              style={{ width: '100%', marginTop: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              Message PM via Change Requests <ArrowRight size={14} />
            </Link>
          </section>

          {/* Financials & Quick Links Card */}
          <section className="surface-card">
            <div className="card-heading">
              <div>
                <h2>Financials & Invoicing</h2>
                <p>Settled payments and project documents.</p>
              </div>
              <CreditCard size={18} />
            </div>

            <div className="project-cost-note" style={{ marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Total Project Cost</span>
                <b>{money(project.totalAmount)}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                <span>Paid so far ({paidPercent}%)</span>
                <b style={{ color: '#16a34a' }}>{money(paid)}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1' }}>
                <span>Remaining Balance</span>
                <b style={{ color: remaining > 0 ? '#d97706' : '#16a34a', fontSize: '15px' }}>
                  {remaining > 0 ? money(remaining) : 'Paid in Full ✓'}
                </b>
              </div>
              {maintEnabled && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1' }}>
                  <span>Monthly Maintenance ({money(maintFee)}/mo)</span>
                  <b style={{ color: maintDue > 0 ? '#d97706' : '#16a34a', fontSize: '13px' }}>
                    {maintDue > 0
                      ? `${money(maintDue)} due (${maintMonths.map(formatMonth).join(', ')})`
                      : `Paid (${maintLabel}) ✓`}
                  </b>
                </div>
              )}

              {remaining > 0 ? (
                isAdmin ? (
                  <Link
                    to={`/projects/${project.projectId}/payments`}
                    className="button button-outline button-small"
                    style={{ width: '100%', marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <CreditCard size={14} /> View Project Payments & Financials →
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="button button-primary button-small"
                    onClick={handleQuickPay}
                    disabled={paying}
                    style={{ width: '100%', marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Zap size={14} fill="#fff" />
                    {paying ? 'Opening Cashfree…' : `Pay Balance (${money(remaining)}) with Cashfree`}
                  </button>
                )
              ) : (
                <div style={{ marginTop: '10px', fontSize: '11.5px', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <CheckCircle2 size={13} /> All invoices settled via Cashfree
                </div>
              )}
            </div>

            <Link className="quick-link-row" to={`/projects/${project.projectId}/payments`}>
              <span className="quick-link-icon">
                <CreditCard size={18} />
              </span>
              <span>
                <b>Cashfree Payments Ledger</b>
                <small>View transactions & download receipts</small>
              </span>
              <ArrowRight size={16} />
            </Link>

            <Link className="quick-link-row" to={`/projects/${project.projectId}/documents`}>
              <span className="quick-link-icon">
                <FileText size={18} />
              </span>
              <span>
                <b>Project Documents & Invoices</b>
                <small>Automated receipts and project files</small>
              </span>
              <ArrowRight size={16} />
            </Link>
          </section>
        </div>
      </div>
    </div>
  )
}
