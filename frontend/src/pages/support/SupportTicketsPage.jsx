import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  FolderKanban,
  LifeBuoy,
  Mail,
  MessageSquare,
  Paperclip,
  Phone,
  Plus,
  Search,
  Send,
  Sparkles,
  Tag,
  UserCheck,
  X
} from 'lucide-react'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import { formatDate } from '../../utils/formatters'
import { validateUploadFile } from '../../utils/validators'

export default function SupportTicketsPage() {
  const [tickets, setTickets] = useState([])
  const [projects, setProjects] = useState([])
  const [activeTicket, setActiveTicket] = useState(null)
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [replyFile, setReplyFile] = useState(null)
  const replyFileInputRef = useRef(null)
  const [newTicket, setNewTicket] = useState({
    projectId: '',
    subject: '',
    category: 'TECHNICAL',
    priority: 'MEDIUM',
    description: '',
    file: null
  })

  const toast = useToast()

  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const [tData, pData] = await Promise.all([
        api.get('/tickets'),
        api.get('/projects')
      ])
      setTickets(Array.isArray(tData) ? tData : [])
      setProjects(Array.isArray(pData) ? pData : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function selectTicket(ticket) {
    setActiveTicket(ticket)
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

  useEffect(() => {
    loadData()
  }, [])

  async function handleCreateTicket(e) {
    e.preventDefault()
    const subject = newTicket.subject.trim()
    const description = newTicket.description.trim()
    if (subject.length < 3 || subject.length > 200) {
      toast('Ticket subject must be between 3 and 200 characters.')
      return
    }
    if (description.length < 5 || description.length > 5000) {
      toast('Ticket description must be between 5 and 5000 characters.')
      return
    }
    const fileErr = validateUploadFile(newTicket.file)
    if (fileErr) {
      toast(fileErr)
      return
    }

    setBusy(true)
    try {
      const formData = new FormData()
      if (newTicket.projectId) formData.append('projectId', newTicket.projectId)
      formData.append('subject', subject)
      formData.append('category', newTicket.category)
      formData.append('priority', newTicket.priority)
      formData.append('description', description)
      if (newTicket.file) {
        formData.append('file', newTicket.file)
      }

      const res = await api.upload('/tickets', formData)
      toast(`Support ticket ${res.ticketNumber} created! Email notification dispatched.`)
      setNewTicket({ projectId: '', subject: '', category: 'TECHNICAL', priority: 'MEDIUM', description: '', file: null })
      setShowCreateModal(false)
      await loadData()
      if (res?.ticketId) selectTicket(res)
    } catch (e) {
      toast('Could not create ticket: ' + e.message)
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
      if (replyFileInputRef.current) {
        replyFileInputRef.current.value = ''
      }

      const [msgs, freshTicket] = await Promise.all([
        api.get(`/tickets/${activeTicket.ticketId}/messages`),
        api.get(`/tickets/${activeTicket.ticketId}`).catch(() => null)
      ])
      setMessages(Array.isArray(msgs) ? msgs : [])
      if (freshTicket && freshTicket.ticketId) {
        setActiveTicket(freshTicket)
      }
      loadData()
    } catch (e) {
      toast('Failed to send comment: ' + e.message)
    } finally {
      setBusy(false)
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

  const filteredTickets = tickets.filter((t) => {
    const matchesQuery =
      (t.subject || '').toLowerCase().includes(query.toLowerCase()) ||
      (t.ticketNumber || '').toLowerCase().includes(query.toLowerCase()) ||
      (t.projectName || '').toLowerCase().includes(query.toLowerCase())
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter
    const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter
    return matchesQuery && matchesStatus && matchesPriority
  })

  const openCount = tickets.filter((t) => t.status === 'OPEN').length
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED').length

  // Ticket detail view
  if (activeTicket) {
    const pStyle = priorityStyles[activeTicket.priority] || priorityStyles.MEDIUM
    const sStyle = statusStyles[activeTicket.status] || { class: 'tone-pending', label: activeTicket.status }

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

        {/* Ticket Header & Assigned Scaalable Contact */}
        <section className="surface-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#0082f9' }}>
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
                  {activeTicket.priority} PRIORITY
                </span>
                <span className={`status-badge ${sStyle.class}`}>
                  <i /> {sStyle.label}
                </span>
              </div>
              <h1 style={{ fontSize: '20px', margin: '4px 0 6px', color: 'var(--text)' }}>
                {activeTicket.subject}
              </h1>
              <span style={{ fontSize: '13px', color: '#64748b' }}>
                {activeTicket.projectName ? (
                  <>Linked Project: <b>{activeTicket.projectName}</b> · </>
                ) : null}
                Created {formatDate(activeTicket.createdAt)}
              </span>
            </div>

            {/* Assigned Scaalable Contact */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px 16px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(0, 130, 249, 0.05)',
                border: '1px solid rgba(0, 130, 249, 0.15)'
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: '#0082f9',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 700,
                  fontSize: '14px'
                }}
              >
                {activeTicket.assignedContactName ? activeTicket.assignedContactName.charAt(0).toUpperCase() : 'S'}
              </div>
              <div>
                <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block' }}>
                  Assigned Contact
                </span>
                <b style={{ fontSize: '14px', color: 'var(--text)', display: 'block' }}>
                  {activeTicket.assignedContactName || 'Scaalable Support'}
                </b>
                <span style={{ fontSize: '12px', color: '#0082f9' }}>
                  {activeTicket.assignedContactEmail}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Discussion Messages */}
        <section className="surface-card" style={{ padding: '20px' }}>
          <div className="card-heading" style={{ marginBottom: '16px' }}>
            <div>
              <h2>Discussion Thread ({messages.length} comments)</h2>
              <p>Project-linked comments and direct communication with Scaalable team.</p>
            </div>
            <MessageSquare size={18} style={{ color: '#0082f9' }} />
          </div>

          {loadingMessages ? (
            <LoadingState label="Loading conversation thread…" />
          ) : (
            <div style={{ display: 'grid', gap: '16px', marginBottom: '24px' }}>
              {messages.map((m) => {
                const isClient = m.senderRole === 'CLIENT'

                return (
                  <div
                    key={m.messageId}
                    style={{
                      display: 'flex',
                      gap: '12px',
                      alignItems: 'flex-start',
                      flexDirection: isClient ? 'row-reverse' : 'row'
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
                              borderRadius: '6px',
                              cursor: 'pointer'
                            }}
                          >
                            <Paperclip size={13} /> {m.attachmentName || 'Download Attachment'} <Download size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Reply Form */}
          <form
            onSubmit={handleSendReply}
            style={{
              borderTop: '1px solid var(--line)',
              paddingTop: '16px',
              display: 'grid',
              gap: '10px'
            }}
          >
            <textarea
              rows={3}
              placeholder="Write a comment or response to your Scaalable contact..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)' }}
            />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label
                  className="button button-outline button-small"
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Paperclip size={13} /> {replyFile ? replyFile.name : 'Attach File / Screenshot'}
                  <input
                    ref={replyFileInputRef}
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
                      if (replyFileInputRef.current) replyFileInputRef.current.value = ''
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
                <Send size={13} /> {busy ? 'Posting…' : 'Post Reply'}
              </button>
            </div>
          </form>
        </section>
      </div>
    )
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="COMMUNICATION & HELPDESK"
        title="Support Tickets & Discussions"
        subtitle="Direct technical support and discussions linked to your projects."
        actions={
          <button
            className="button button-primary"
            onClick={() => setShowCreateModal((v) => !v)}
          >
            {showCreateModal ? <X size={16} /> : <Plus size={16} />}
            {showCreateModal ? 'Cancel' : 'Open Support Ticket'}
          </button>
        }
      />

      {/* ── Summary Stats ── */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <StatCard
          icon={LifeBuoy}
          label="Total Tickets"
          value={tickets.length}
          note="All project workspaces"
          tone="blue"
        />
        <StatCard
          icon={Clock}
          label="Active Tickets"
          value={openCount + inProgressCount}
          note={`${openCount} Open, ${inProgressCount} Underway`}
          tone="amber"
        />
        <StatCard
          icon={CheckCircle2}
          label="Resolved Tickets"
          value={resolvedCount}
          note="Closed & delivered"
          tone="green"
        />
      </div>

      {/* ── New Ticket Form ── */}
      {showCreateModal && (
        <form className="surface-card admin-form" onSubmit={handleCreateTicket}>
          <div className="card-heading">
            <div>
              <h3>Open a New Support Ticket</h3>
              <p>Link your issue to a project for fast triage by the assigned engineer.</p>
            </div>
            <button type="button" className="icon-button" onClick={() => setShowCreateModal(false)}>
              <X size={16} />
            </button>
          </div>

          <div className="form-two">
            <label className="form-field">
              <span>Link to Project (Optional)</span>
              <select
                value={newTicket.projectId}
                onChange={(e) => setNewTicket({ ...newTicket, projectId: e.target.value })}
              >
                <option value="">General Support (No Project)</option>
                {projects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectName} (PRJ-{String(p.projectId).padStart(4, '0')})
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Priority Level</span>
              <select
                value={newTicket.priority}
                onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })}
              >
                <option value="LOW">Low (General Inquiry)</option>
                <option value="MEDIUM">Medium (Standard Issue)</option>
                <option value="HIGH">High (Impacts work / feature)</option>
                <option value="URGENT">Urgent (Critical blocker)</option>
              </select>
            </label>
          </div>

          <div className="form-two">
            <label className="form-field">
              <span>Ticket Subject</span>
              <input
                required
                placeholder="e.g. Issue with database index during high load"
                value={newTicket.subject}
                onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
              />
            </label>

            <label className="form-field">
              <span>Attach File / Screenshot (Optional)</span>
              <input
                type="file"
                onChange={(e) => setNewTicket({ ...newTicket, file: e.target.files?.[0] || null })}
              />
            </label>
          </div>

          <label className="form-field">
            <span>Detailed Problem Description</span>
            <textarea
              required
              rows={4}
              placeholder="Describe the issue, steps to reproduce, or questions in detail..."
              value={newTicket.description}
              onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
            />
          </label>

          <button
            type="submit"
            className="button button-primary"
            disabled={busy}
            style={{ width: 'fit-content' }}
          >
            <Send size={15} /> {busy ? 'Creating Ticket…' : 'Submit Ticket & Start Discussion'}
          </button>
        </form>
      )}

      {/* ── Toolbar: Search & Filters ── */}
      <div className="toolbar-row" style={{ flexWrap: 'wrap', gap: '10px' }}>
        <label className="search-input" style={{ minWidth: '240px' }}>
          <Search size={17} />
          <input
            placeholder="Search tickets by subject, #ID, or project…"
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
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="WAITING_FOR_CLIENT">Waiting for Client</option>
            <option value="RESOLVED">Resolved</option>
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <b style={{ color: '#0082f9', fontSize: '13px' }}>{t.ticketNumber}</b>
                      {t.projectName && (
                        <span style={{ fontSize: '11px', background: 'rgba(0,0,0,0.05)', padding: '2px 7px', borderRadius: '4px', color: 'var(--text)' }}>
                          {t.projectName}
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

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: '#64748b', borderTop: '1px solid var(--line)', paddingTop: '8px', marginTop: '6px' }}>
                  <span>
                    Assigned Contact: <b>{t.assignedContactName || 'Scaalable Team'}</b>
                  </span>
                  <span style={{ color: '#0082f9', fontWeight: 600 }}>Open Discussion →</span>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={LifeBuoy}
          title="No support tickets match your filters"
          description="Try clearing your search query or filters, or open a new support ticket."
        />
      )}
    </div>
  )
}
