export default function EmptyState({ icon: Icon, title, description, action }) {
  return <div className="empty-state"><div className="empty-state-icon">{Icon && <Icon size={25}/>}</div><b>{title}</b><p>{description}</p>{action}</div>
}
