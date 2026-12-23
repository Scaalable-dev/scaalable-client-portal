import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Filter,
  FolderKanban,
  LifeBuoy,
  Mail,
  MessageSquare,
  MessageSquarePlus,
  Paperclip,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Tag,
  Trash2,
  UserCheck,
  Users,
  X
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import { formatDate } from '../../utils/formatters'
import { isValidEmail, isValidOptionalPhone, validateUploadFile } from '../../utils/validators'

export default function AdminSupportTicketsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') === 'feedback' ? 'FEEDBACK' : 'TICKETS'
  const [activeTab, setActiveTab] = useState(initialTab)

  // Support Tickets State
  const [tickets, setTickets] = useState([])
  const [clients, setClients] = useState([])
  const [projects, setProjects] = useState([])
  const [activeTicket, setActiveTicket] = useState(null)
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState(searchParams.get('query') || '')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')

  // Edit fields for active ticket
  const [ticketStatus, setTicketStatus] = useState('OPEN')
  const [ticketPriority, setTicketPriority] = useState('MEDIUM')
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactRole, setContactRole] = useState('')

  const [busy, setBusy] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [replyFile, setReplyFile] = useState(null)
  const fileInputRef = useRef(null)

  // Change Requests & Feedback State
  const [changeRequests, setChangeRequests] = useState([])
  const [crQuery, setCrQuery] = useState('')
  const [crStatusFilter, setCrStatusFilter] = useState('ALL')
  const [crPriorityFilter, setCrPriorityFilter] = useState('ALL')
  const [editingRemarks, setEditingRemarks] = useState({})

  const toast = useToast()

  function handleTabChange(tab) {
    setActiveTab(tab)
    if (tab === 'FEEDBACK') {
      searchParams.set('tab', 'feedback')
    } else {
      searchParams.delete('tab')
    }
    setSearchParams(searchParams)
  }

  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const [tData, pData, cData, crData] = await Promise.all([
        api.get('/admin/tickets'),
        api.get('/admin/projects'),
        api.get('/admin/clients'),
        api.get('/admin/change-requests').catch(() => [])
      ])
      setTickets(Array.isArray(tData) ? tData : [])
      setProjects(Array.isArray(pData) ? pData : [])
      setClients(Array.isArray(cData) ? cData : [])
      setChangeRequests(Array.isArray(crData) ? crData : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Sync tab from URL if it changes
  useEffect(() => {
    const tabParam = searchParams.get('tab')
    if (tabParam === 'feedback' && activeTab !== 'FEEDBACK') {
      setActiveTab('FEEDBACK')
    } else if (!tabParam && activeTab === 'FEEDBACK') {
      setActiveTab('TICKETS')
    }
    if (searchParams.get('query')) {
      setQuery(searchParams.get('query'))
      setCrQuery(searchParams.get('query'))
    }
  }, [searchParams])

  async function selectTicket(ticket) {
    setActiveTicket(ticket)
    setTicketStatus(ticket.status)
    setTicketPriority(ticket.priority)
    setContactName(ticket.assignedContactName || 'Vikram Malhotra')
    setContactEmail(ticket.assignedContactEmail || 'support@scaalable.com')
    setContactPhone(ticket.assignedContactPhone || '+91 98765 43210')
    setContactRole(ticket.assignedContactRole || 'Senior Technical Support Lead')

    setLoadingMessages(true)
    try {
      const msgs = await api.get(`/tickets/${ticket.ticketId}/messages`)
      setMessages(Array.isArray(msgs) ? msgs : [])
    } catch (e) {
      toast('Failed to load discussion messages: ' + e.message)
    } finally {
      setLoadingMessages(false)
    }
  }

  // Quick 1-click status update (e.g. mark as RESOLVED or REOPEN)
  async function quickUpdateTicketStatus(ticketId, newStatus) {
    setBusy(true)
    try {
      const updated = await api.patch(`/admin/tickets/${ticketId}/status`, { status: newStatus })
      toast(`Ticket status updated to ${newStatus.replace('_', ' ')}.`)
      if (activeTicket && activeTicket.ticketId === ticketId) {
        setActiveTicket(updated)
        setTicketStatus(newStatus)
      }
      loadData()
    } catch (e) {
      toast('Failed to update ticket status: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveTicketSettings() {
    if (!activeTicket) return
    const trimmedEmail = contactEmail.trim()
    const trimmedPhone = contactPhone.trim()
    if (contactName.trim().length > 100 || contactRole.trim().length > 100) {
      toast('Assigned contact name and role must be 100 characters or fewer.')
      return
    }
    if (trimmedEmail && (trimmedEmail.length > 100 || !isValidEmail(trimmedEmail))) {
      toast('Enter a valid contact email address.')
      return
    }
    if (trimmedPhone && (trimmedPhone.length > 20 || !isValidOptionalPhone(trimmedPhone))) {
      toast('Enter a valid contact phone number (7–20 digits).')
      return
    }
    setBusy(true)
    try {
      const updated = await api.patch(`/admin/tickets/${activeTicket.ticketId}/status`, {
        status: ticketStatus,
        priority: ticketPriority,
        assignedContactName: contactName.trim(),
        assignedContactEmail: trimmedEmail,
        assignedContactPhone: trimmedPhone,
        assignedContactRole: contactRole.trim()
      })
      toast('Ticket status and assigned contact updated. Client notified by email.')
      setActiveTicket(updated)
      loadData()
    } catch (e) {
      toast('Failed to update ticket: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSendReply(e) {
    e.preventDefault()
    const trimmedReply = replyText.trim()
    if (!trimmedReply && !replyFile) return
    if (!activeTicket) return
    if (trimmedReply.length > 4000) {
      toast('Reply cannot exceed 4000 characters.')
      return
    }
    const fileErr = validateUploadFile(replyFile)
    if (fileErr) {
      toast(fileErr)
      return
    }

    setBusy(true)
    try {
      const formData = new FormData()
      formData.append('message', trimmedReply || 'Shared an attachment.')
      if (replyFile) {
        formData.append('file', replyFile)
      }

      await api.upload(`/tickets/${activeTicket.ticketId}/messages`, formData)
      setReplyText('')
      setReplyFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      const [msgs, freshTicket] = await Promise.all([
        api.get(`/tickets/${activeTicket.ticketId}/messages`),
        api.get(`/tickets/${activeTicket.ticketId}`).catch(() => null)
      ])
      setMessages(Array.isArray(msgs) ? msgs : [])
      if (freshTicket && freshTicket.ticketId) {
        setActiveTicket(freshTicket)
        setTicketStatus(freshTicket.status)
        setTicketPriority(freshTicket.priority)
      }
      loadData()
      toast('Reply sent. Client notified via email.')
    } catch (e) {
      toast('Failed to post reply: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  // Change Request Actions
  async function handleUpdateCRStatus(crId, newStatus, remarks) {
    try {
      await api.patch(`/admin/change-requests/${crId}`, {
        status: newStatus,
        adminRemarks: remarks
      })
      toast('Change request updated with remarks.')
      loadData()
    } catch (e) {
      toast('Failed to update change request: ' + e.message)
    }
  }

  async function handleDeleteCR(crId) {
    if (!window.confirm('Are you sure you want to delete this client change request?')) return
    try {
      await api.delete(`/admin/change-requests/${crId}`)
      toast('Change request deleted.')
      loadData()
    } catch (e) {
      toast('Failed to delete change request: ' + e.message)
    }
  }

  const priorityStyles = {
    LOW: { bg: '#f1f5f9', color: '#475569' },
    MEDIUM: { bg: '#eff6ff', color: '#1d4ed8' },
    HIGH: { bg: '#fef3c7', color: '#d97706' },
    URGENT: { bg: '#fee2e2', color: '#dc2626' }
  }

  const statusStyles = {
    OPEN: { class: 'tone-pending', label: 'Open' },
    IN_PROGRESS: { class: 'tone-active', label: 'In Progress' },
    WAITING_FOR_CLIENT: { class: 'tone-warning', label: 'Waiting for Client' },
    RESOLVED: { class: 'tone-success', label: 'Resolved' },
    CLOSED: { class: 'tone-failed', label: 'Closed' }
  }

  const crStatusStyles = {
    SUBMITTED: { class: 'tone-pending', label: 'Submitted (New)' },
    IN_REVIEW: { class: 'tone-active', label: 'In Review' },
    APPROVED: { class: 'tone-success', label: 'Approved' },
    RESOLVED: { class: 'tone-success', label: 'Resolved' },
    REJECTED: { class: 'tone-failed', label: 'Rejected' }
  }

  // Support Tickets filtering
  const filteredTickets = tickets.filter((t) => {
    const matchesQuery =
      (t.subject || '').toLowerCase().includes(query.toLowerCase()) ||
      (t.ticketNumber || '').toLowerCase().includes(query.toLowerCase()) ||
      (t.clientName || '').toLowerCase().includes(query.toLowerCase()) ||
      (t.projectName || '').toLowerCase().includes(query.toLowerCase())

    let matchesStatus = true
    if (statusFilter === 'NEEDS_ATTENTION') {
      matchesStatus = t.status === 'OPEN' || t.status === 'IN_PROGRESS' || t.status === 'WAITING_FOR_CLIENT'
    } else if (statusFilter !== 'ALL') {
      matchesStatus = t.status === statusFilter
    }

    const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter
    return matchesQuery && matchesStatus && matchesPriority
  })

  const openCount = tickets.filter((t) => t.status === 'OPEN').length
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED').length

  // Change Requests filtering
  const filteredCRs = changeRequests.filter((cr) => {
    const matchesQuery =
      (cr.title || '').toLowerCase().includes(crQuery.toLowerCase()) ||
      (cr.description || '').toLowerCase().includes(crQuery.toLowerCase()) ||
      (cr.clientName || '').toLowerCase().includes(crQuery.toLowerCase()) ||
      (cr.projectName || '').toLowerCase().includes(crQuery.toLowerCase())

    let matchesStatus = true
    if (crStatusFilter === 'PENDING') {
      matchesStatus = cr.status === 'SUBMITTED' || cr.status === 'IN_REVIEW'
    } else if (crStatusFilter !== 'ALL') {
      matchesStatus = cr.status === crStatusFilter
    }

    const matchesPriority = crPriorityFilter === 'ALL' || cr.priority === crPriorityFilter
    return matchesQuery && matchesStatus && matchesPriority
  })

  const pendingCRCount = changeRequests.filter(
    (cr) => cr.status === 'SUBMITTED' || cr.status === 'IN_REVIEW'
  ).length
  const approvedCRCount = changeRequests.filter(
    (cr) => cr.status === 'APPROVED' || cr.status === 'RESOLVED'
  ).length

  // ── ACTIVE TICKET DETAIL VIEW ──
  if (activeTicket) {
    const pStyle = priorityStyles[activeTicket.priority] || priorityStyles.MEDIUM
    const sStyle = statusStyles[activeTicket.status] || { class: 'tone-pending', label: activeTicket.status }
    const isResolved = activeTicket.status === 'RESOLVED'

    return (
      <div className="page-stack">
        <button
          type="button"
          className="button button-outline button-small"
          onClick={() => setActiveTicket(null)}
          style={{ width: 'fit-content', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <ArrowLeft size={14} /> Back to All Tickets
        </button>

        {/* Admin Ticket Controls & Assigned Contact Manager */}
        <section className="surface-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#0082f9' }}>
                  {activeTicket.ticketNumber}
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: pStyle.bg,
                    color: pStyle.color
                  }}
                >
                  {activeTicket.priority}
                </span>
                <span className={`status-badge ${sStyle.class}`}>
                  <i /> {sStyle.label}
                </span>
              </div>
              <h1 style={{ fontSize: '20px', margin: '4px 0 6px', color: 'var(--text)' }}>
                {activeTicket.subject}
              </h1>
              <span style={{ fontSize: '13px', color: '#64748b' }}>
                Client: <b>{activeTicket.clientName}</b> ({activeTicket.clientEmail}) ·{' '}
                {activeTicket.projectName ? (
                  <>Project: <b>{activeTicket.projectName}</b> · </>
                ) : null}
                Created {formatDate(activeTicket.createdAt)}
              </span>
            </div>

            {/* Quick 1-Click Resolve Action in Detail Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                className="button"
                style={{
                  background: isResolved ? '#f8fafc' : '#16a34a',
                  color: isResolved ? '#0f172a' : '#fff',
                  border: isResolved ? '1px solid #cbd5e1' : 'none',
                  fontWeight: 600,
                  fontSize: '13px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 16px',
                  boxShadow: isResolved ? 'none' : '0 2px 8px rgba(22, 163, 74, 0.25)'
                }}
                disabled={busy}
                onClick={() => quickUpdateTicketStatus(activeTicket.ticketId, isResolved ? 'IN_PROGRESS' : 'RESOLVED')}
              >
                <CheckCircle2 size={16} />
                {isResolved ? '↺ Reopen Ticket (Move to In Progress)' : '✓ Mark Ticket as Resolved'}
              </button>
            </div>
          </div>

          <div
            style={{
              padding: '16px',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(0,0,0,0.02)',
              border: '1px solid var(--line)',
              display: 'grid',
              gap: '12px'
            }}
          >
            <b style={{ fontSize: '13px', color: 'var(--text)' }}>Manage Status, Priority & Assigned Scaalable Contact:</b>

            <div className="form-two">
              <label className="form-field">
                <span>Ticket Status</span>
                <select value={ticketStatus} onChange={(e) => setTicketStatus(e.target.value)}>
                  <option value="OPEN">Open (New)</option>
                  <option value="IN_PROGRESS">In Progress (Investigating)</option>
                  <option value="WAITING_FOR_CLIENT">Waiting for Client Response</option>
                  <option value="RESOLVED">Resolved (Fixed)</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </label>

              <label className="form-field">
                <span>Priority Level</span>
                <select value={ticketPriority} onChange={(e) => setTicketPriority(e.target.value)}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </label>
            </div>

            <div className="form-two">
              <label className="form-field">
                <span>Assigned Contact Name</span>
                <input value={contactName} onChange={(e) => setContactName(e.target.value)} />
              </label>

              <label className="form-field">
                <span>Assigned Contact Email</span>
                <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
              </label>
            </div>

            <div className="form-two">
              <label className="form-field">
                <span>Assigned Contact Phone</span>
                <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
              </label>

              <label className="form-field">
                <span>Assigned Contact Role</span>
                <input value={contactRole} onChange={(e) => setContactRole(e.target.value)} />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
              <button
                type="button"
                className="button button-primary button-small"
                disabled={busy}
                onClick={handleSaveTicketSettings}
              >
                <Save size={14} /> {busy ? 'Saving…' : 'Save Ticket Settings'}
              </button>
            </div>
          </div>
        </section>

        {/* Discussion Thread */}
        <section className="surface-card">
          <div className="card-heading">
            <div>
              <h2>Discussion Thread & Client Inquiries</h2>
              <p>Post updates and reply directly to the client. Responses trigger instant email notification.</p>
            </div>
          </div>

          <div style={{ display: 'grid', gap: '16px', padding: '10px 0' }}>
            {messages.map((m) => {
              const isClient = m.senderRole === 'CLIENT'
              return (
                <div
                  key={m.messageId}
                  style={{
                    display: 'flex',
                    flexDirection: isClient ? 'row' : 'row-reverse',
                    gap: '12px',
                    alignItems: 'flex-start'
                  }}
                >
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: isClient ? '#2563eb' : '#059669',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: '13px',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0
                    }}
                  >
                    {m.senderName ? m.senderName.charAt(0).toUpperCase() : 'U'}
                  </div>

                  <div
                    style={{
                      maxWidth: '80%',
                      padding: '14px 16px',
                      borderRadius: '12px',
                      background: isClient ? 'rgba(37, 99, 235, 0.06)' : 'rgba(5, 150, 105, 0.06)',
                      border: isClient ? '1px solid rgba(37, 99, 235, 0.2)' : '1px solid rgba(5, 150, 105, 0.2)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '6px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
                        {m.senderName}
                        <span
                          style={{
                            marginLeft: '6px',
                            fontSize: '10.5px',
                            fontWeight: 600,
                            padding: '1px 6px',
                            borderRadius: '4px',
                            background: isClient ? '#dbeafe' : '#d1fae5',
                            color: isClient ? '#1e40af' : '#065f46'
                          }}
                        >
                          {isClient ? 'Client' : 'Scaalable Team'}
                        </span>
                      </span>
                      <small style={{ color: '#64748b', fontSize: '11.5px' }}>
                        {formatDate(m.createdAt)}
                      </small>
                    </div>

                    <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text)', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                      {m.message}
                    </p>

                    {m.attachmentUrl && (
                      <div style={{ marginTop: '10px' }}>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.download(`/tickets/attachments/${m.attachmentUrl}`, m.attachmentName || 'attachment')
                            } catch (err) {
                              toast(err.message || 'Could not download attachment.')
                            }
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: '#0082f9',
                            background: '#fff',
                            border: '1px solid #cbd5e1',
                            padding: '5px 10px',
                            borderRadius: '4px',
                            cursor: 'pointer'
                          }}
                        >
                          <Download size={13} /> {m.attachmentName || 'Download Attachment'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Admin Reply Form */}
          <form onSubmit={handleSendReply} style={{ marginTop: '20px', borderTop: '1px solid var(--line)', paddingTop: '16px' }}>
            <label className="form-field">
              <span>Reply to Client:</span>
              <textarea
                rows={3}
                placeholder="Write your technical explanation, update, or resolution note for the client..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
              />
            </label>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <label className="button button-outline button-small" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Paperclip size={14} />
                  <span>{replyFile ? replyFile.name : 'Attach File'}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    style={{ display: 'none' }}
                    onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                  />
                </label>
                {replyFile && (
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => {
                      setReplyFile(null)
                      if (fileInputRef.current) fileInputRef.current.value = ''
                    }}
                    style={{ color: '#ef4444' }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="button button-primary button-small"
                disabled={busy || (!replyText.trim() && !replyFile)}
              >
                <Send size={13} /> {busy ? 'Posting…' : 'Send Reply to Client'}
              </button>
            </div>
          </form>
        </section>
      </div>
    )
  }

  // ── MAIN VIEW: TAB SWITCHER (TICKETS vs CLIENT FEEDBACK) ──
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="CLIENT HELPDESK & COMMUNICATION CONSOLE"
        title="Helpdesk, Tickets & Client Feedback"
        subtitle="Manage client inquiries, technical support tickets, and project change requests across all active accounts."
      />

      {/* ── Top Level Navigation Tabs ── */}
      <div
        style={{
          display: 'flex',
          gap: '10px',
          borderBottom: '2px solid var(--line)',
          paddingBottom: '12px',
          marginBottom: '10px'
        }}
      >
        <button
          type="button"
          onClick={() => handleTabChange('TICKETS')}
          style={{
            padding: '9px 18px',
            fontSize: '13.5px',
            fontWeight: 700,
            borderRadius: 'var(--radius-sm)',
            border: activeTab === 'TICKETS' ? '2px solid #0082f9' : '1px solid var(--line)',
            background: activeTab === 'TICKETS' ? '#0082f9' : '#fff',
            color: activeTab === 'TICKETS' ? '#fff' : 'var(--text)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.15s ease'
          }}
        >
          <LifeBuoy size={17} />
          Support Tickets ({tickets.length})
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('FEEDBACK')}
          style={{
            padding: '9px 18px',
            fontSize: '13.5px',
            fontWeight: 700,
            borderRadius: 'var(--radius-sm)',
            border: activeTab === 'FEEDBACK' ? '2px solid #0082f9' : '1px solid var(--line)',
            background: activeTab === 'FEEDBACK' ? '#0082f9' : '#fff',
            color: activeTab === 'FEEDBACK' ? '#fff' : 'var(--text)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.15s ease'
          }}
        >
          <MessageSquarePlus size={17} />
          Client Change Requests & Feedback ({changeRequests.length})
          {pendingCRCount > 0 && (
            <span
              style={{
                background: activeTab === 'FEEDBACK' ? '#fff' : '#ef4444',
                color: activeTab === 'FEEDBACK' ? '#dc2626' : '#fff',
                fontSize: '11px',
                fontWeight: 800,
                padding: '1px 7px',
                borderRadius: '999px'
              }}
            >
              {pendingCRCount} Pending Review
            </span>
          )}
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════
          TAB 1: SUPPORT TICKETS & DISCUSSIONS
          ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'TICKETS' && (
        <>
          {/* ── Summary Stat Cards (Interactive Click-Filters) ── */}
          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <div
              onClick={() => setStatusFilter('ALL')}
              style={{
                cursor: 'pointer',
                borderRadius: 'var(--radius-lg)',
                outline: statusFilter === 'ALL' ? '2px solid #0082f9' : 'none'
              }}
              title="Click to view all tickets"
            >
              <StatCard
                icon={LifeBuoy}
                label="Total Tickets"
                value={tickets.length}
                note="Click to show all"
                tone="blue"
              />
            </div>

            <div
              onClick={() => setStatusFilter('NEEDS_ATTENTION')}
              style={{
                cursor: 'pointer',
                borderRadius: 'var(--radius-lg)',
                outline: statusFilter === 'NEEDS_ATTENTION' ? '2px solid #d97706' : 'none'
              }}
              title="Click to filter tickets needing attention"
            >
              <StatCard
                icon={Clock}
                label="Needs Attention"
                value={openCount + inProgressCount}
                note={`${openCount} Open, ${inProgressCount} Underway (Click to filter)`}
                tone="amber"
              />
            </div>

            <div
              onClick={() => setStatusFilter('RESOLVED')}
              style={{
                cursor: 'pointer',
                borderRadius: 'var(--radius-lg)',
                outline: statusFilter === 'RESOLVED' ? '2px solid #16a34a' : 'none'
              }}
              title="Click to filter resolved tickets"
            >
              <StatCard
                icon={CheckCircle2}
                label="Resolved"
                value={resolvedCount}
                note="Closed & delivered (Click to filter)"
                tone="green"
              />
            </div>
          </div>

          {/* ── Toolbar: Search & Filters ── */}
          <div className="toolbar-row" style={{ flexWrap: 'wrap', gap: '10px' }}>
            <label className="search-input" style={{ minWidth: '240px' }}>
              <Search size={17} />
              <input
                placeholder="Search tickets by subject, #ID, client or project…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ padding: '7px 10px', fontSize: '13px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)' }}
              >
                <option value="ALL">All Statuses</option>
                <option value="NEEDS_ATTENTION">⚡ Needs Attention (Open & Underway)</option>
                <option value="RESOLVED">✓ Resolved (Fixed)</option>
                <option value="OPEN">Open (New)</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="WAITING_FOR_CLIENT">Waiting for Client</option>
                <option value="CLOSED">Closed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                style={{ padding: '7px 10px', fontSize: '13px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)' }}
              >
                <option value="ALL">All Priorities</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>

              <span className="muted-count">{filteredTickets.length} tickets</span>
            </div>
          </div>

          {/* ── Tickets List ── */}
          {loading ? (
            <LoadingState label="Loading support tickets…" />
          ) : error ? (
            <ErrorState message={error} onRetry={loadData} />
          ) : filteredTickets.length ? (
            <div style={{ display: 'grid', gap: '12px' }}>
              {filteredTickets.map((t) => {
                const pStyle = priorityStyles[t.priority] || priorityStyles.MEDIUM
                const sStyle = statusStyles[t.status] || { class: 'tone-pending', label: t.status }
                const isResolved = t.status === 'RESOLVED'

                return (
                  <div
                    key={t.ticketId}
                    onClick={() => selectTicket(t)}
                    className="surface-card"
                    style={{
                      padding: '16px 18px',
                      cursor: 'pointer',
                      border: '1px solid var(--line)',
                      transition: 'border-color 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                          <b style={{ color: '#0082f9', fontSize: '13px' }}>{t.ticketNumber}</b>
                          <span style={{ fontSize: '11px', background: 'rgba(0,0,0,0.05)', padding: '2px 7px', borderRadius: '4px', color: 'var(--text)' }}>
                            Client: {t.clientName}
                          </span>
                          {t.projectName && (
                            <span style={{ fontSize: '11px', background: 'rgba(0,130,249,0.08)', color: '#0082f9', padding: '2px 7px', borderRadius: '4px' }}>
                              Project: {t.projectName}
                            </span>
                          )}
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '4px',
                              background: pStyle.bg,
                              color: pStyle.color
                            }}
                          >
                            {t.priority}
                          </span>
                          <span className={`status-badge ${sStyle.class}`}>
                            <i /> {sStyle.label}
                          </span>
                        </div>
                        <h3 style={{ fontSize: '15.5px', margin: 0, color: 'var(--text)' }}>
                          {t.subject}
                        </h3>
                      </div>

                      <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                          Updated {formatDate(t.updatedAt)}
                        </span>
                        <span
                          style={{
                            fontSize: '11.5px',
                            color: '#0082f9',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            background: 'rgba(0,130,249,0.06)',
                            padding: '2px 8px',
                            borderRadius: '999px'
                          }}
                        >
                          <MessageSquare size={12} /> {t.messageCount || 1} comments
                        </span>
                      </div>
                    </div>

                    <p style={{ margin: '8px 0 10px', fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}>
                      {String(t.description || '').length > 180 ? String(t.description || '').slice(0, 180) + '…' : (t.description || '')}
                    </p>

                    {/* Footer with Quick 1-Click Status Push and Manage Link */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '12px',
                        color: '#64748b',
                        borderTop: '1px solid var(--line)',
                        paddingTop: '10px',
                        marginTop: '8px',
                        flexWrap: 'wrap',
                        gap: '10px'
                      }}
                    >
                      <span>
                        Assigned: <b>{t.assignedContactName || 'Vikram Malhotra'}</b> ({t.assignedContactRole || 'Support Lead'})
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {/* 1-Click Quick Push from Needs Attention to Resolved */}
                        <button
                          type="button"
                          className="button button-small"
                          style={{
                            background: isResolved ? '#f8fafc' : '#16a34a',
                            color: isResolved ? '#334155' : '#fff',
                            border: isResolved ? '1px solid #cbd5e1' : 'none',
                            fontWeight: 700,
                            padding: '5px 12px',
                            fontSize: '12px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            boxShadow: isResolved ? 'none' : '0 2px 6px rgba(22, 163, 74, 0.2)'
                          }}
                          onClick={(e) => {
                            e.stopPropagation()
                            quickUpdateTicketStatus(t.ticketId, isResolved ? 'IN_PROGRESS' : 'RESOLVED')
                          }}
                        >
                          <CheckCircle2 size={13} />
                          {isResolved ? '↺ Reopen Ticket' : '✓ Mark Resolved'}
                        </button>

                        <span style={{ color: '#0082f9', fontWeight: 600 }}>Manage & Reply →</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={LifeBuoy}
              title="No support tickets match your filters"
              description="Try changing your search query or status filter."
            />
          )}
        </>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 2: CENTRAL CLIENT CHANGE REQUESTS & FEEDBACK CONSOLE
          ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'FEEDBACK' && (
        <>
          {/* ── Summary Stats for Feedback & Change Requests ── */}
          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <div
              onClick={() => setCrStatusFilter('ALL')}
              style={{
                cursor: 'pointer',
                borderRadius: 'var(--radius-lg)',
                outline: crStatusFilter === 'ALL' ? '2px solid #0082f9' : 'none'
              }}
              title="Click to view all change requests"
            >
              <StatCard
                icon={MessageSquarePlus}
                label="Total Change Requests"
                value={changeRequests.length}
                note="Across all client projects"
                tone="blue"
              />
            </div>

            <div
              onClick={() => setCrStatusFilter('PENDING')}
              style={{
                cursor: 'pointer',
                borderRadius: 'var(--radius-lg)',
                outline: crStatusFilter === 'PENDING' ? '2px solid #d97706' : 'none'
              }}
              title="Click to filter pending requests"
            >
              <StatCard
                icon={Clock}
                label="Pending PM Review"
                value={pendingCRCount}
                note="Submitted & awaiting response (Click to filter)"
                tone="amber"
              />
            </div>

            <div
              onClick={() => setCrStatusFilter('APPROVED')}
              style={{
                cursor: 'pointer',
                borderRadius: 'var(--radius-lg)',
                outline: crStatusFilter === 'APPROVED' ? '2px solid #16a34a' : 'none'
              }}
              title="Click to filter approved requests"
            >
              <StatCard
                icon={CheckCircle2}
                label="Approved & Resolved"
                value={approvedCRCount}
                note="Signed off or resolved (Click to filter)"
                tone="green"
              />
            </div>
          </div>

          {/* ── Toolbar: Search & Filters for Change Requests ── */}
          <div className="toolbar-row" style={{ flexWrap: 'wrap', gap: '10px' }}>
            <label className="search-input" style={{ minWidth: '240px' }}>
              <Search size={17} />
              <input
                placeholder="Search change requests by title, client, or project…"
                value={crQuery}
                onChange={(e) => setCrQuery(e.target.value)}
              />
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={crStatusFilter}
                onChange={(e) => setCrStatusFilter(e.target.value)}
                style={{ padding: '7px 10px', fontSize: '13px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)' }}
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">⚡ Pending PM Review (Submitted & In Review)</option>
                <option value="SUBMITTED">Submitted (New)</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="APPROVED">Approved</option>
                <option value="RESOLVED">Resolved</option>
                <option value="REJECTED">Rejected</option>
              </select>

              <select
                value={crPriorityFilter}
                onChange={(e) => setCrPriorityFilter(e.target.value)}
                style={{ padding: '7px 10px', fontSize: '13px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)' }}
              >
                <option value="ALL">All Priorities</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>

              <span className="muted-count">{filteredCRs.length} change requests</span>
            </div>
          </div>

          {/* ── Change Requests List ── */}
          {loading ? (
            <LoadingState label="Loading client feedback & change requests…" />
          ) : error ? (
            <ErrorState message={error} onRetry={loadData} />
          ) : filteredCRs.length ? (
            <div style={{ display: 'grid', gap: '14px' }}>
              {filteredCRs.map((cr) => {
                const pStyle = priorityStyles[cr.priority] || priorityStyles.MEDIUM
                const sStyle = crStatusStyles[cr.status] || { class: 'tone-pending', label: cr.status }

                return (
                  <div
                    key={cr.id}
                    className="surface-card"
                    style={{
                      padding: '18px 20px',
                      border: '1px solid var(--line)',
                      borderRadius: 'var(--radius-md)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: pStyle.bg,
                              color: pStyle.color
                            }}
                          >
                            {cr.priority} PRIORITY
                          </span>

                          <span className={`status-badge ${sStyle.class}`}>
                            <i /> {sStyle.label}
                          </span>

                          {cr.projectName && (
                            <Link
                              to={`/admin/projects/${cr.projectId}`}
                              style={{
                                fontSize: '11px',
                                fontWeight: 600,
                                background: 'rgba(0,130,249,0.08)',
                                color: '#0082f9',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px'
                              }}
                            >
                              Project: {cr.projectName} <ExternalLink size={11} />
                            </Link>
                          )}

                          <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                            Client: <b>{cr.clientName || 'Client'}</b>
                          </span>

                          <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                            · Submitted {formatDate(cr.createdAt)}
                          </span>
                        </div>

                        <h3 style={{ fontSize: '16px', margin: '4px 0 6px', color: 'var(--text)' }}>
                          {cr.title}
                        </h3>
                      </div>

                      {/* Status Selector & Delete button */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <select
                          value={cr.status}
                          onChange={(e) => handleUpdateCRStatus(cr.id, e.target.value, cr.adminRemarks || '')}
                          style={{
                            padding: '6px 12px',
                            fontSize: '12.5px',
                            fontWeight: 600,
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--line)',
                            background: '#fff',
                            color: 'var(--text)'
                          }}
                        >
                          <option value="SUBMITTED">Submitted</option>
                          <option value="IN_REVIEW">In Review</option>
                          <option value="APPROVED">Approved</option>
                          <option value="RESOLVED">Resolved</option>
                          <option value="REJECTED">Rejected</option>
                        </select>

                        <button
                          type="button"
                          className="icon-button"
                          title="Delete change request"
                          onClick={() => handleDeleteCR(cr.id)}
                          style={{ color: '#94a3b8' }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <p style={{ margin: '10px 0 14px', fontSize: '13.5px', color: 'var(--text)', lineHeight: 1.55 }}>
                      {cr.description}
                    </p>

                    {/* PM Remarks / Response Field */}
                    <div
                      style={{
                        background: 'rgba(0, 130, 249, 0.04)',
                        border: '1px solid rgba(0, 130, 249, 0.15)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '12px 14px',
                        marginTop: '10px'
                      }}
                    >
                      <b style={{ fontSize: '12px', color: '#0082f9', display: 'block', marginBottom: '6px' }}>
                        Project Manager Official Response (visible to client):
                      </b>

                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <input
                          id={`cr-input-${cr.id}`}
                          defaultValue={cr.adminRemarks || ''}
                          placeholder="Write feedback, approval note, or milestone addition for the client..."
                          style={{
                            flex: 1,
                            minWidth: '220px',
                            padding: '7px 12px',
                            fontSize: '12.5px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--line)',
                            background: '#fff'
                          }}
                        />
                        <button
                          type="button"
                          className="button button-primary button-small"
                          onClick={() => {
                            const input = document.getElementById(`cr-input-${cr.id}`)
                            if (input) handleUpdateCRStatus(cr.id, cr.status, input.value)
                          }}
                        >
                          <Send size={13} /> Save & Send Response
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={MessageSquarePlus}
              title="No client feedback or change requests match your filters"
              description="New change requests submitted by clients will automatically show up here."
            />
          )}
        </>
      )}
    </div>
  )
}
