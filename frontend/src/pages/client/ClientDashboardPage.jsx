import { useEffect, useState } from 'react'
import { ArrowRight, BriefcaseBusiness, CheckCircle2, Clock3, FolderKanban, Plus, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import StatusBadge from '../../components/ui/StatusBadge'
import ProjectProgressBar from '../../components/ui/ProjectProgressBar'
import EmptyState from '../../components/ui/EmptyState'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import { formatDate } from '../../utils/formatters'

export default function ClientDashboardPage() {
  const {user}=useAuth(); const [projects,setProjects]=useState([]); const [services,setServices]=useState([]); const [dashboard,setDashboard]=useState(null); const [loading,setLoading]=useState(true); const [error,setError]=useState('')
  async function load(){setLoading(true);setError('');try{const [p,s,d]=await Promise.all([api.get('/projects').catch(()=>[]),api.get('/services',{public:true}).catch(()=>[]),api.get('/dashboard/client').catch(()=>null)]);setProjects(Array.isArray(p)?p:[]);setServices(Array.isArray(s)?s:[]);setDashboard(d)}catch(e){setError(e.message)}finally{setLoading(false)}}
  useEffect(()=>{load()},[])
  const pending=projects.filter(p=>p.projectStatus==='PENDING').length, active=projects.filter(p=>p.projectStatus==='IN_PROGRESS').length, completed=projects.filter(p=>p.projectStatus==='COMPLETED').length
  return <div className="page-stack">
    <PageHeader eyebrow="CLIENT WORKSPACE" title={`Welcome, ${user?.companyName || 'Client'}.`} subtitle="Here's an overview of your projects and activity." actions={<><Link className="button button-outline" to="/services"><BriefcaseBusiness size={16}/> Browse services</Link><Link className="button button-primary" to="/projects/new"><Plus size={16}/> New project</Link></>}/>
    <div className="stats-grid">
      <StatCard icon={FolderKanban} label="Total Projects" value={dashboard?.totalProjects ?? projects.length} note="Your project portfolio" tone="blue"/>
      <StatCard icon={Clock3} label="Active" value={dashboard?.activeProjects ?? active} note="Currently underway" tone="green"/>
      <StatCard icon={Clock3} label="Pending" value={dashboard?.pendingProjects ?? pending} note="Awaiting kickoff" tone="amber"/>
      <StatCard icon={CheckCircle2} label="Completed" value={dashboard?.completedProjects ?? completed} note="Successfully delivered" tone="purple"/>
    </div>
    {error&&<ErrorState message={error} onRetry={load}/>}
    <div className="dashboard-columns">
      <section className="surface-card"><div className="card-heading"><div><h2>Recent Projects</h2><p>Stay up to date with your latest work.</p></div><Link to="/projects" className="inline-link">View all <ArrowRight size={15}/></Link></div>
        {loading?<LoadingState label="Loading projects…"/>:projects.length?<div className="table-wrap"><table className="data-table"><thead><tr><th>PROJECT NAME</th><th>SERVICE</th><th>PROGRESS & STATUS</th><th>CREATED ON</th><th>ACTION</th></tr></thead><tbody>{projects.slice(0,5).map(p=><tr key={p.projectId}><td><b className="table-primary">{p.projectName}</b></td><td>{p.serviceName||'—'}</td><td><ProjectProgressBar compact percentage={p.progressPercentage} status={p.projectStatus} deadline={p.estimatedDeadline} completedDetails={p.completedDetails} projectName={p.projectName} projectId={p.projectId}/></td><td>{formatDate(p.createdAt)}</td><td><Link className="table-action" to={`/projects/${p.projectId}`}>View</Link></td></tr>)}</tbody></table></div>:<EmptyState icon={FolderKanban} title="No projects yet" description="Browse services and create your first project." action={<Link className="button button-primary button-small" to="/services">Explore services <ArrowRight size={14}/></Link>}/>}
      </section>
      <section className="surface-card"><div className="card-heading"><div><h2>Our Services</h2><p>Choose a service to get started.</p></div><Link to="/services" className="icon-link"><ArrowRight size={16}/></Link></div>
        <div className="service-mini-grid">{services.slice(0,4).map((s,i)=><Link to={`/projects/new?serviceId=${s.serviceId}`} className="service-mini-card" key={s.serviceId}><span className={`service-mini-icon service-color-${i%4}`}><BriefcaseBusiness size={19}/></span><b>{s.name}</b><small>{s.description}</small><span className="mini-action">Book service <ArrowRight size={12}/></span></Link>)}</div>
      </section>
    </div>
    <section className="collaboration-banner"><div className="collaboration-icon"><Sparkles size={20}/></div><div><b>Your work, all in one place</b><p>Documents, project status and payment history are kept organized inside each project.</p></div><div className="banner-checks"><span><CheckCircle2 size={14}/> Clear status</span><span><CheckCircle2 size={14}/> Shared files</span><span><CheckCircle2 size={14}/> Project history</span></div></section>
  </div>
}
