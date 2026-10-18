export default function SidebarLink({ item, active, onClick }) {
  const Icon = item.icon
  return <button className={`sidebar-link ${active ? 'active' : ''}`} onClick={onClick}><Icon size={17}/><span>{item.label}</span></button>
}
