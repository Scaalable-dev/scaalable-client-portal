import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  LifeBuoy,
  Mail,
  MessageSquare,
  Paperclip,
  Phone,
  Plus,
  Send,
  Sparkles,
  Tag,
  User,
  UserCheck,
  X
} from 'lucide-react'
import { api } from '../../../services/api'
import { useToast } from '../../../context/ToastContext'
import LoadingState from '../../../components/ui/LoadingState'
import ErrorState from '../../../components/ui/ErrorState'
import EmptyState from '../../../components/ui/EmptyState'
import { formatDate } from '../../../utils/formatters'
import { validateUploadFile } from '../../../utils/validators'

export default function ProjectSupportTab({ project }) {
  const [tickets, setTickets] = useState([])
  const [activeTicket, setActiveTicket] = useState(null)
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [error, setError] = useState('')
  const [replyText, setReplyText] = useState('')
  const [replyFile, setReplyFile] = useState(null)
  const replyFileInputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newTicket, setNewTicket] = useState({
    subject: '',
    category: 'TECHNICAL',
    priority: 'MEDIUM',
    description: '',
    file: null
  })

  const toast = useToast()

  async function loadTickets() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get(`/projects/${project.projectId}/tickets`)
      setTickets(Array.isArray(data) ? data : [])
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
    if (project?.projectId) {
      loadTickets()
    }
  }, [project?.projectId])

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
      formData.append('projectId', project.projectId)
      formData.append('subject', subject)
      formData.append('category', newTicket.category)
      formData.append('priority', newTicket.priority)
      formData.append('description', description)
      if (newTicket.file) {
        formData.append('file', newTicket.file)
      }

      const res = await api.upload('/tickets', formData)
      toast(`Support ticket ${res.ticketNumber} created successfully!`)
      setNewTicket({ subject: '', category: 'TECHNICAL', priority: 'MEDIUM', description: '', file: null })
      setShowCreateModal(false)
      await loadTickets()
      if (res?.ticketId) {
        selectTicket(res)
      }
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
      formData.append('message', replyText.trim() || 'Shared an attachment.')
      if (replyFile) {
        formData.append('file', replyFile)
      }

      await api.upload(`/tickets/${activeTicket.ticketId}/messages`, formData)
      setReplyText('')
      setReplyFile(null)
      if (replyFileInputRef.current) {
        replyFileInputRef.current.value = ''
      }

      // Refresh messages and ticket list + fresh active ticket
      const [msgs, freshTicket] = await Promise.all([
        api.get(`/tickets/${activeTicket.ticketId}/messages`),
        api.get(`/tickets/${activeTicket.ticketId}`).catch(() => null)
      ])
      setMessages(Array.isArray(msgs) ? msgs : [])
      if (freshTicket && freshTicket.ticketId) {
        setActiveTicket(freshTicket)
      }
      loadTickets()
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

  // Render Discussion Thread View if a ticket is selected
  if (activeTicket) {
    const pStyle = priorityStyles[activeTicket.priority] || priorityStyles.MEDIUM
    const sStyle = statusStyles[activeTicket.status] || { class: 'tone-pending', label: activeTicket.status }

    return (
      <div style={{ display: 'grid', gap: '16px' }}>
        <button
          type="button"
          className="button button-outline button-small"
          onClick={() => setActiveTicket(null)}
          style={{ width: 'fit-content', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <ArrowLeft size={14} /> Back to Project Discussions & Tickets
        </button>

        {/* Ticket Header & Assigned Contact Card */}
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
              <h2 style={{ fontSize: '19px', margin: '4px 0 6px', color: 'var(--text)' }}>
                {activeTicket.subject}
              </h2>
              <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                Linked to <b>{project.projectName}</b> · Created {formatDate(activeTicket.createdAt)}
              </span>
            </div>

            {/* Assigned Scaalable Contact Pill */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(0, 130, 249, 0.05)',
                border: '1px solid rgba(0, 130, 249, 0.15)'
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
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
                <b style={{ fontSize: '13.5px', color: 'var(--text)', display: 'block' }}>
                  {activeTicket.assignedContactName || 'Scaalable Support'}
                </b>
                <span style={{ fontSize: '11.5px', color: '#0082f9' }}>
                  {activeTicket.assignedContactEmail}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Messages & Discussion Timeline ── */}
        <section className="surface-card" style={{ padding: '20px' }}>
          <div className="card-heading" style={{ marginBottom: '16px' }}>
            <div>
              <h3>Discussion Thread ({messages.length} comments)</h3>
              <p>All communication is documented and linked to this project ticket.</p>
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
                        maxWidth: '82%',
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

                      {/* File attachment link */}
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

          {/* ── Reply Box ── */}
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

  // Default View: Tickets List for this project
  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <section className="surface-card">
        <div className="card-heading" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2>Project Support & Discussions</h2>
            <p>Every ticket and conversation is directly linked to this project workspace.</p>
          </div>
          <button
            className="button button-primary"
            onClick={() => setShowCreateModal((v) => !v)}
          >
            {showCreateModal ? <X size={16} /> : <Plus size={16} />}
            {showCreateModal ? 'Cancel' : 'New Support Ticket'}
          </button>
        </div>

        <div className="notice-strip" style={{ marginTop: '12px' }}>
          <Sparkles size={16} style={{ color: '#0082f9' }} />
          <span>
            Email notifications are automatically dispatched when a ticket is created or updated. You and your assigned Scaalable contact stay in sync in real time.
          </span>
        </div>
      </section>

      {/* ── Create Ticket Form ── */}
      {showCreateModal && (
        <form className="surface-card admin-form" onSubmit={handleCreateTicket}>
          <div className="card-heading">
            <div>
              <h3>Open a Support Ticket for {project.projectName}</h3>
              <p>Our engineering support team will respond directly in this discussion thread.</p>
            </div>
            <button type="button" className="icon-button" onClick={() => setShowCreateModal(false)}>
              <X size={16} />
            </button>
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
              <span>Category</span>
              <select
                value={newTicket.category}
                onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
              >
                <option value="TECHNICAL">Technical & Bugs</option>
                <option value="BILLING">Billing & Payments</option>
                <option value="SCOPE">Scope & Specifications</option>
                <option value="GENERAL">General Support</option>
              </select>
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

      {/* ── Tickets Table / List ── */}
      {loading ? (
        <LoadingState label="Loading project support tickets…" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadTickets} />
      ) : tickets.length ? (
        <div style={{ display: 'grid', gap: '12px' }}>
          {tickets.map((t) => {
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
                  transition: 'transform 0.15s ease, border-color 0.15s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <b style={{ color: '#0082f9', fontSize: '13px' }}>{t.ticketNumber}</b>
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
                    Contact: <b>{t.assignedContactName || 'Scaalable Team'}</b>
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
          title="No discussions or support tickets yet"
          description="Have questions or technical requests for this project? Open a ticket to start a direct discussion with your assigned team."
          action={
            <button
              className="button button-primary button-small"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus size={14} /> Open First Ticket
            </button>
          }
        />
      )}
    </div>
  )
}
