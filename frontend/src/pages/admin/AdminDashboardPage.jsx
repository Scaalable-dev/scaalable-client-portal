import { useEffect,useState } from 'react'
import { Activity, BriefcaseBusiness, CheckCircle2, Clock3, FolderKanban, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import StatusBadge from '../../components/ui/StatusBadge'
import ProjectProgressBar from '../../components/ui/ProjectProgressBar'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import { formatDate } from '../../utils/formatters'

export default function AdminDashboardPage(){
 const [data,setData]=useState(null),[projects,setProjects]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[pendingCRs,setPendingCRs]=useState(0),[openTickets,setOpenTickets]=useState(0)
 async function load(){setLoading(true);setError('');try{const [d,p,crs,tkts]=await Promise.all([api.get('/dashboard/admin').catch(()=>null),api.get('/admin/projects').catch(()=>api.get('/projects')).catch(()=>[]),api.get('/admin/change-requests').catch(()=>[]),api.get('/admin/tickets').catch(()=>[])]);setData(d);setProjects(Array.isArray(p)?p:[]);const pCr=(Array.isArray(crs)?crs:[]).filter(c=>c.status==='SUBMITTED'||c.status==='IN_REVIEW').length;const pTk=(Array.isArray(tkts)?tkts:[]).filter(t=>t.status==='OPEN'||t.status==='IN_PROGRESS').length;setPendingCRs(pCr);setOpenTickets(pTk);if(!d&&(!p||!p.length))setError('Could not load dashboard data. Make sure the backend is running and you are logged in as Admin.')}catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[])
 const total=data?.totalProjects??projects.length,pending=data?.pendingProjects??projects.filter(p=>p.projectStatus==='PENDING').length,active=data?.activeProjects??projects.filter(p=>p.projectStatus==='IN_PROGRESS').length,completed=data?.completedProjects??projects.filter(p=>p.projectStatus==='COMPLETED').length
 return <div className="page-stack"><PageHeader eyebrow="ADMINISTRATION" title="Admin Dashboard" subtitle="Overview of all client and project activity."/>
 {pendingCRs > 0 && (
   <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 'var(--radius-sm)', padding: '13px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
     <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
       <span style={{ fontSize: '18px' }}>🔔</span>
       <div>
         <b style={{ color: '#92400e', fontSize: '13.5px' }}>{pendingCRs} Client Change Request{pendingCRs > 1 ? 's' : ''} Awaiting Review</b>
         <p style={{ margin: '2px 0 0', color: '#b45309', fontSize: '12px' }}>New feedback has been submitted by clients that require Project Manager response.</p>
       </div>
     </div>
     <Link to="/admin/support?tab=feedback" className="button button-small" style={{ background: '#d97706', color: '#fff', border: 'none', fontWeight: 600, fontSize: '12px' }}>
       Review Change Requests ↗
     </Link>
   </div>
 )}
 {openTickets > 0 && (
   <div style={{ background: 'rgba(0,130,249,0.06)', border: '1px solid rgba(0,130,249,0.2)', borderRadius: 'var(--radius-sm)', padding: '13px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
     <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
       <span style={{ fontSize: '18px' }}>🎫</span>
       <div>
         <b style={{ color: '#0082f9', fontSize: '13.5px' }}>{openTickets} Support Ticket{openTickets > 1 ? 's' : ''} Need Attention</b>
         <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: '12px' }}>Client inquiries and technical discussions waiting for support reply.</p>
       </div>
     </div>
     <Link to="/admin/support" className="button button-small button-primary" style={{ fontWeight: 600, fontSize: '12px' }}>
       Open Helpdesk ↗
     </Link>
   </div>
 )}
 {error&&<ErrorState message={error} onRetry={load}/>}
 <div className="stats-grid"><StatCard icon={Users} label="Total Clients" value={data?.totalClients??'—'} note="Registered clients" tone="blue"/><StatCard icon={BriefcaseBusiness} label="Total Services" value={data?.totalServices??'—'} note="Available services" tone="amber"/><StatCard icon={FolderKanban} label="Total Projects" value={total} note="Across all clients" tone="purple"/><StatCard icon={Activity} label="In Progress" value={active} note="Currently underway" tone="green"/></div>
 <div className="dashboard-columns admin-dashboard-columns"><section className="surface-card"><div className="card-heading"><div><h2>Project Status</h2><p>Distribution of project work.</p></div></div><div className="status-summary"><div className="status-total"><b>{total}</b><span>Projects</span></div><div className="status-legend"><span><i className="legend-blue"/> In Progress <b>{active}</b></span><span><i className="legend-amber"/> Pending <b>{pending}</b></span><span><i className="legend-green"/> Completed <b>{completed}</b></span></div></div></section>
 <section className="surface-card"><div className="card-heading"><div><h2>Quick Access</h2><p>Manage the portal.</p></div></div><div className="quick-access-grid"><Link to="/admin/clients"><Users size={19}/><b>Clients</b><span>View client accounts</span></Link><Link to="/admin/services"><BriefcaseBusiness size={19}/><b>Services</b><span>Manage catalogue</span></Link><Link to="/admin/projects"><FolderKanban size={19}/><b>Projects</b><span>Review all projects</span></Link></div></section></div>
 <section className="surface-card"><div className="card-heading"><div><h2>Recent Projects</h2><p>Latest activity across the portal.</p></div><Link className="inline-link" to="/admin/projects">View all projects ↗</Link></div>{loading?<LoadingState/>:projects.length?<div className="table-wrap"><table className="data-table"><thead><tr><th>PROJECT NAME</th><th>CLIENT</th><th>SERVICE</th><th>PROGRESS & STATUS</th><th>CREATED ON</th><th>ACTION</th></tr></thead><tbody>{projects.slice(0,6).map(p=><tr key={p.projectId}><td><b className="table-primary">{p.projectName}</b></td><td>{p.companyName||p.clientName||'—'}</td><td>{p.serviceName||'—'}</td><td><ProjectProgressBar compact percentage={p.progressPercentage} status={p.projectStatus} deadline={p.estimatedDeadline} completedDetails={p.completedDetails} projectName={p.projectName} projectId={p.projectId}/></td><td>{formatDate(p.createdAt)}</td><td><Link className="table-action" to={`/admin/projects/${p.projectId}`}>View</Link></td></tr>)}</tbody></table></div>:<EmptyState icon={FolderKanban} title="No projects yet" description="New client projects will appear here."/>}</section>
 </div>
}
