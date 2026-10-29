export const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2
}).format(Number(value || 0))

export const formatDate = value => {
  if (!value) return '—'
  const d = new Date(value)
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export const statusLabel = value => String(value || 'PENDING').replaceAll('_', ' ')

export const statusTone = value => {
  const status = String(value || 'PENDING').toLowerCase()
  if (status === 'in_progress' || status === 'in progress' || status === 'active') return 'progress'
  if (status === 'completed' || status === 'success') return 'success'
  if (status === 'failed') return 'failed'
  return 'pending'
}

export const initials = value => (value || 'CP').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase()
