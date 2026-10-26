export default function SidebarLink({ item, active, onClick }) {
  const Icon = item.icon
  return (
    <button className={`sidebar-link ${active ? 'active' : ''}`} onClick={onClick}>
      <Icon size={17}/>
      <span>{item.label}</span>
      {item.badge != null && item.badge > 0 && (
        <span style={{
          marginLeft: 'auto',
          background: item.badgeColor || '#ef4444',
          color: '#fff',
          fontSize: '10.5px',
          fontWeight: 700,
          padding: '1px 6px',
          borderRadius: '999px',
          lineHeight: '14px'
        }}>
          {item.badge}
        </span>
      )}
    </button>
  )
}
