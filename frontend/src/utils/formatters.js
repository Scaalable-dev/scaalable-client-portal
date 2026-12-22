export const money = value => {
  const num = Number(value)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 2
  }).format(Number.isFinite(num) ? num : 0)
}

export const formatDate = value => {
  if (!value) return '—'
  try {
    const d = new Date(value)
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  } catch {
    return '—'
  }
}

export const statusLabel = value => String(value || 'PENDING').replaceAll('_', ' ')

export const statusTone = value => {
  const status = String(value || 'PENDING').toLowerCase()
  if (status === 'in_progress' || status === 'in progress' || status === 'active') return 'progress'
  if (status === 'completed' || status === 'success') return 'success'
  if (status === 'failed') return 'failed'
  return 'pending'
}

export const initials = value => String(value || 'CP').trim().split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || 'CP'
