import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Clock3,
  Flame,
  Milestone,
  Sparkles,
  Zap
} from 'lucide-react'
import { api } from '../../../services/api'
import StatCard from '../../../components/ui/StatCard'
import LoadingState from '../../../components/ui/LoadingState'
import ErrorState from '../../../components/ui/ErrorState'
import { formatDate, statusLabel } from '../../../utils/formatters'

export default function ProjectMilestonesTab({ project }) {
  const [milestones, setMilestones] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadMilestones() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get(`/projects/${project.projectId}/milestones`)
      setMilestones(Array.isArray(data) ? data : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (project?.projectId) {
      loadMilestones()
    }
  }, [project?.projectId])

  if (loading) return <LoadingState label="Loading project milestones & analytics…" />
  if (error) return <ErrorState message={error} onRetry={loadMilestones} />

  const total = milestones.length
  const completed = milestones.filter(m => m.status === 'COMPLETED').length
  const inProgress = milestones.filter(m => m.status === 'IN_PROGRESS').length
  const pending = total - completed - inProgress
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0

  // Calculate launch countdown safely
  let launchText = 'Scheduled'
  let launchDays = null
  let launchTone = 'normal'
  const targetLaunch = project.targetLaunchDate || project.estimatedDeadline

  if (targetLaunch) {
    try {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const launch = new Date(targetLaunch)
      if (!Number.isNaN(launch.getTime())) {
        launch.setHours(0, 0, 0, 0)
        const diff = Math.round((launch - today) / (1000 * 60 * 60 * 24))
        launchDays = diff

        if (completionRate === 100) {
          launchText = 'Delivered & Launched'
          launchTone = 'success'
        } else if (diff < 0) {
          launchText = `${Math.abs(diff)}d past target launch`
          launchTone = 'danger'
        } else if (diff === 0) {
          launchText = 'Launching Today!'
          launchTone = 'warning'
        } else {
          launchText = `${diff} Days to Launch`
          launchTone = diff <= 7 ? 'warning' : 'normal'
        }
      }
    } catch {
      launchText = formatDate(targetLaunch)
    }
  }

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* ── Analytics Metric Cards ── */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        <StatCard
          icon={Milestone}
          label={`Milestones Delivered (${completionRate}%)`}
          value={`${completed} / ${total}`}
          note={`${inProgress} active phase underway`}
          tone="blue"
        />
        <StatCard
          icon={Calendar}
          label={`Target: ${targetLaunch ? formatDate(targetLaunch) : 'To be set'}`}
          value={launchText}
          note={completionRate === 100 ? 'All milestones signed off' : 'Live delivery tracking'}
          tone="purple"
        />
        <StatCard
          icon={Award}
          label="Current Lifecycle Status"
          value={statusLabel(project.projectStatus)}
          note="Verified by PM"
          tone="amber"
        />
      </div>

      {/* ── Visual Milestone Stepper Pipeline ── */}
      <section className="surface-card">
        <div className="card-heading">
          <div>
            <h2>Project Milestones & Task Roadmap</h2>
            <p>Step-by-step progress from project kickoff through final delivery and launch.</p>
          </div>
          <span className="status-badge tone-info">
            <i /> {completed} of {total} Complete
          </span>
        </div>

        {/* Pipeline Bar */}
        <div style={{ marginBottom: '24px', padding: '16px 0 8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted)' }}>OVERALL MILESTONE PROGRESS</span>
            <b style={{ fontSize: '13px', color: completionRate === 100 ? '#16a34a' : 'var(--blue)' }}>{completionRate}%</b>
          </div>
          <div style={{ width: '100%', height: '8px', background: 'rgba(0,0,0,0.06)', borderRadius: '999px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${completionRate}%`,
                height: '100%',
                background: completionRate === 100 ? '#16a34a' : 'linear-gradient(90deg, #0082f9, #38bdf8)',
                transition: 'width 0.4s ease'
              }}
            />
          </div>
        </div>

        {/* Milestone Cards List */}
        <div style={{ display: 'grid', gap: '12px' }}>
          {milestones.map((m, idx) => {
            const isDone = m.status === 'COMPLETED'
            const isCurrent = m.status === 'IN_PROGRESS'

            return (
              <div
                key={m.milestoneId || idx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '14px',
                  padding: '16px',
                  borderRadius: 'var(--radius-sm)',
                  border: isCurrent
                    ? '1.5px solid #0082f9'
                    : isDone
                    ? '1px solid rgba(22, 163, 74, 0.25)'
                    : '1px solid var(--line)',
                  background: isCurrent
                    ? 'rgba(0, 130, 249, 0.04)'
                    : isDone
                    ? 'rgba(22, 163, 74, 0.02)'
                    : 'var(--surface)',
                  transition: 'border-color var(--transition-fast)'
                }}
              >
                {/* Status Indicator Icon */}
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    marginTop: '2px',
                    background: isDone
                      ? '#16a34a'
                      : isCurrent
                      ? '#0082f9'
                      : '#e2e8f0',
                    color: isDone || isCurrent ? '#fff' : '#64748b'
                  }}
                >
                  {isDone ? <CheckCircle2 size={18} /> : isCurrent ? <Clock3 size={18} /> : <span style={{ fontSize: '13px', fontWeight: 'bold' }}>{m.orderIndex || idx + 1}</span>}
                </div>

                {/* Milestone Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <b style={{ fontSize: '14.5px', color: 'var(--text)' }}>{m.title}</b>
                    <span
                      className={`status-badge ${
                        isDone ? 'tone-success' : isCurrent ? 'tone-active' : 'tone-pending'
                      }`}
                    >
                      <i /> {isDone ? 'Completed' : isCurrent ? 'In Progress' : 'Pending'}
                    </span>
                  </div>

                  {m.description && (
                    <p style={{ margin: '6px 0 8px', fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}>
                      {m.description}
                    </p>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    {m.targetDate && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={13} /> Target: <b>{formatDate(m.targetDate)}</b>
                      </span>
                    )}
                    {isDone && m.completedAt && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#16a34a' }}>
                        <CheckCircle2 size={13} /> Completed {formatDate(m.completedAt)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
