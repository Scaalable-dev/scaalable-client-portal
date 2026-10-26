import { useEffect, useId, useRef, useState } from 'react'
import { Calendar, CheckCircle2, Clock, AlertTriangle, Sparkles, X, Info, FileText } from 'lucide-react'
import { formatDate } from '../../utils/formatters'

export default function ProjectProgressBar({
  percentage = 0,
  status = 'PENDING',
  deadline = null,
  completedDetails = '',
  showDetails = false,
  compact = false,
  projectName = '',
  projectId = null
}) {
  const dialogId = useId()
  const dialogRef = useRef(null)
  const [isOpen, setIsOpen] = useState(false)

  // Safe percentage parsing
  const pct = Math.max(0, Math.min(100, Math.round(Number(percentage || 0))))

  // Safe status string parsing (never throws on null or undefined)
  const safeStatus = String(status || 'PENDING')
  const statusLabel = safeStatus.replaceAll('_', ' ')

  // Safe completed details string
  const detailsText = typeof completedDetails === 'string' ? completedDetails : (completedDetails ? String(completedDetails) : '')

  // Calculate deadline metadata safely
  let deadlineNote = ''
  let deadlineTone = 'normal'
  let formattedDeadline = ''
  if (deadline) {
    try {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const due = new Date(deadline)
      if (!isNaN(due.getTime())) {
        due.setHours(0, 0, 0, 0)
        const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24))

        if (pct === 100) {
          deadlineNote = 'Completed'
          deadlineTone = 'success'
        } else if (diffDays < 0) {
          deadlineNote = `${Math.abs(diffDays)}d overdue`
          deadlineTone = 'danger'
        } else if (diffDays === 0) {
          deadlineNote = 'Due today'
          deadlineTone = 'warning'
        } else if (diffDays === 1) {
          deadlineNote = '1 day remaining'
          deadlineTone = 'warning'
        } else {
          deadlineNote = `${diffDays} days remaining`
          deadlineTone = 'normal'
        }
        formattedDeadline = formatDate(deadline)
      }
    } catch {
      // Graceful fallback if date is invalid
      formattedDeadline = String(deadline)
    }
  }

  const toneClass =
    pct === 100
      ? 'progress-tone-completed'
      : pct > 0
      ? 'progress-tone-active'
      : 'progress-tone-pending'

  // Modern Web Guidance: Fallback for browsers without closedby support
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const handleBackdropClick = (event) => {
        if (event.target !== dialog) return
        const rect = dialog.getBoundingClientRect()
        const isInside = (
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width
        )
        if (!isInside) {
          dialog.close()
        }
      }
      dialog.addEventListener('click', handleBackdropClick)
      return () => dialog.removeEventListener('click', handleBackdropClick)
    }
  }, [])

  function handleOpenModal(e) {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    setIsOpen(true)
    try {
      if (dialogRef.current && !dialogRef.current.open) {
        dialogRef.current.showModal()
      }
    } catch {
      // Fallback
    }
  }

  function handleCloseModal(e) {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    try {
      dialogRef.current?.close()
    } catch {
      // Fallback
    }
    setIsOpen(false)
  }

  // The Modal Dialog containing the admin summary
  const summaryModal = (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="project-milestone-dialog"
      aria-labelledby={`dialog-title-${dialogId}`}
      onClose={() => setIsOpen(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="milestone-dialog-header">
        <div className="milestone-dialog-title">
          <div className="milestone-dialog-eyebrow">
            <Sparkles size={13} /> PROJECT MILESTONE & STATUS
          </div>
          <h2 id={`dialog-title-${dialogId}`}>
            {projectName ? projectName : 'Project Progress Details'}
          </h2>
          {projectId && (
            <span className="milestone-dialog-id">
              PRJ-{String(projectId).padStart(4, '0')}
            </span>
          )}
        </div>
        <button
          type="button"
          className="milestone-dialog-close"
          onClick={handleCloseModal}
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
      </div>

      <div className="milestone-dialog-body">
        {/* Progress bar and metrics */}
        <div className={`project-progress-card ${toneClass}`} style={{ margin: 0 }}>
          <div className="project-progress-header">
            <div>
              <span className="project-progress-eyebrow">
                <Sparkles size={13} /> COMPLETION
              </span>
              <div className="project-progress-pct-row">
                <b className="project-progress-number">{pct}%</b>
                <span className="project-progress-status-badge">
                  {pct === 100 ? 'COMPLETED' : pct > 0 ? 'IN PROGRESS' : 'NOT STARTED'}
                </span>
              </div>
            </div>

            <div className="project-progress-deadline-box">
              <span className="deadline-label">ESTIMATED COMPLETION</span>
              {formattedDeadline ? (
                <div className={`deadline-value tone-${deadlineTone}`}>
                  <Calendar size={14} />
                  <b>{formattedDeadline}</b>
                  {deadlineNote && <small>({deadlineNote})</small>}
                </div>
              ) : (
                <div className="deadline-value text-muted">
                  <Clock size={14} />
                  <span>To be scheduled by Admin</span>
                </div>
              )}
            </div>
          </div>

          <div className="project-progress-bar-wrap">
            <progress
              className="project-progress-bar"
              value={pct}
              max="100"
              aria-label={`Project progress: ${pct}% completed`}
            />
          </div>
        </div>

        {/* Admin Completed Work Summary */}
        <div className="milestone-summary-section">
          <div className="milestone-summary-heading">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={18} color="#16a34a" />
              <h3>What Has Been Completed (Admin Summary)</h3>
            </div>
            <span className="milestone-summary-tag">Managed by Admin</span>
          </div>

          {detailsText && detailsText.trim() ? (
            <div className="milestone-deliverables-list">
              {detailsText
                .split('\n')
                .map(line => line.trim())
                .filter(Boolean)
                .map((line, idx) => (
                  <div key={idx} className="milestone-deliverable-item">
                    <span className="milestone-check-badge">✓</span>
                    <p>{line.replace(/^[•\-*]\s*/, '')}</p>
                  </div>
                ))}
            </div>
          ) : (
            <div className="milestone-empty-notice">
              <Clock size={16} />
              <div>
                <b>No milestone notes recorded yet</b>
                <p>
                  As your project progresses, specific deliverables, notes, and release updates will be documented here by your project administrator.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="milestone-dialog-footer">
        <button
          type="button"
          className="button button-primary button-small"
          onClick={handleCloseModal}
        >
          Close Summary
        </button>
      </div>
    </dialog>
  )

  if (compact) {
    return (
      <>
        <button
          type="button"
          className={`project-progress-compact project-progress-compact-btn ${toneClass}`}
          onClick={handleOpenModal}
          title="Click to view full project status & milestone summary"
          aria-haspopup="dialog"
        >
          <div className="progress-compact-row">
            <progress
              className="project-progress-bar"
              value={pct}
              max="100"
              aria-label={`Project completion: ${pct}%`}
            />
            <span className="progress-compact-pct">{pct}%</span>
          </div>
          {formattedDeadline ? (
            <small className={`progress-compact-deadline tone-${deadlineTone}`}>
              <Calendar size={11} /> {formattedDeadline}
              {deadlineNote && ` (${deadlineNote})`}
            </small>
          ) : (
            <small className="progress-compact-deadline text-muted">
              {statusLabel}
            </small>
          )}
          <span className="project-progress-compact-hint">
            <Info size={10} /> View summary
          </span>
        </button>

        {summaryModal}
      </>
    )
  }

  return (
    <>
      <div className={`project-progress-card ${toneClass}`}>
        <div className="project-progress-header">
          <div>
            <span className="project-progress-eyebrow">
              <Sparkles size={13} /> PROJECT COMPLETION
            </span>
            <div className="project-progress-pct-row">
              <b className="project-progress-number">{pct}%</b>
              <span className="project-progress-status-badge">
                {pct === 100 ? 'COMPLETED' : pct > 0 ? 'IN PROGRESS' : 'NOT STARTED'}
              </span>
            </div>
          </div>

          <div className="project-progress-deadline-box">
            <span className="deadline-label">ESTIMATED COMPLETION</span>
            {formattedDeadline ? (
              <div className={`deadline-value tone-${deadlineTone}`}>
                <Calendar size={14} />
                <b>{formattedDeadline}</b>
                {deadlineNote && <small>({deadlineNote})</small>}
              </div>
            ) : (
              <div className="deadline-value text-muted">
                <Clock size={14} />
                <span>To be scheduled by Admin</span>
              </div>
            )}
          </div>
        </div>

        <div
          className="project-progress-bar-wrap is-clickable"
          onClick={handleOpenModal}
          title="Click to view full milestone summary modal"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              handleOpenModal(e)
            }
          }}
        >
          <progress
            className="project-progress-bar"
            value={pct}
            max="100"
            aria-label={`Project progress: ${pct}% completed. Click to view summary.`}
          />
        </div>

        {showDetails && (
          <div className="project-completed-details">
            <div className="completed-details-header" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={15} />
                <b>What Has Been Completed</b>
              </div>
              <button
                type="button"
                className="button-link"
                style={{ fontSize: '11px', color: 'var(--blue)', cursor: 'pointer', background: 'none', border: 'none', padding: 0 }}
                onClick={handleOpenModal}
              >
                Expand summary ↗
              </button>
            </div>
            {detailsText && detailsText.trim() ? (
              <div className="completed-details-body">
                {detailsText.split('\n').map(l => l.trim()).filter(Boolean).map((line, idx) => (
                  <p key={idx}>{line.replace(/^[•\-*]\s*/, '')}</p>
                ))}
              </div>
            ) : (
              <p className="completed-details-empty">
                No specific milestone notes recorded yet. As your project progresses, completed deliverables will be documented here by your project manager.
              </p>
            )}
          </div>
        )}
      </div>

      {summaryModal}
    </>
  )
}
