export default function StatCard({ icon: Icon, label, value, note, tone = 'blue' }) {
  return <article className="stat-card"><div className={`stat-icon stat-${tone}`}><Icon size={19}/></div><span className="stat-label">{label}</span><strong>{value ?? '—'}</strong><small>{note}</small></article>
}
