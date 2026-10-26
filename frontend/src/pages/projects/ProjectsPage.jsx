import { useEffect, useState } from 'react'
import { ArrowRight, FolderKanban, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api'
import PageHeader from '../../components/ui/PageHeader'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import SearchInput from '../../components/ui/SearchInput'
import ProjectProgressBar from '../../components/ui/ProjectProgressBar'
import { formatDate } from '../../utils/formatters'

export default function ProjectsPage(){
 const [projects,setProjects]=useState([]),[query,setQuery]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState('')
 async function load(){setLoading(true);setError('');try{const d=await api.get('/projects');setProjects(Array.isArray(d)?d:[])}catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[])
 const filtered=projects.filter(p=>`${p.projectName} ${p.serviceName} ${p.projectStatus}`.toLowerCase().includes(query.toLowerCase()))
 return <div className="page-stack"><PageHeader eyebrow="PROJECT TRACKER" title="My Projects" subtitle="View and manage all your projects." actions={<Link to="/projects/new" className="button button-primary"><Plus size={16}/> New Project</Link>}/>
 <div className="toolbar-row"><SearchInput value={query} onChange={setQuery} placeholder="Search projects…"/><span className="muted-count">{filtered.length} projects</span></div>
 {error&&<ErrorState message={error} onRetry={load}/>}
 {loading?<LoadingState label="Loading projects…"/>:filtered.length?<section className="surface-card table-card"><div className="table-wrap"><table className="data-table"><thead><tr><th>PROJECT NAME</th><th>SERVICE</th><th>PROGRESS & STATUS</th><th>CREATED ON</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map(p=><tr key={p.projectId}><td><div className="project-cell"><span className="project-cell-icon"><FolderKanban size={17}/></span><span><b className="table-primary">{p.projectName}</b><small>PRJ-{String(p.projectId).padStart(4,'0')}</small></span></div></td><td>{p.serviceName||'—'}</td><td><ProjectProgressBar compact percentage={p.progressPercentage} status={p.projectStatus} deadline={p.estimatedDeadline} completedDetails={p.completedDetails} projectName={p.projectName} projectId={p.projectId} /></td><td>{formatDate(p.createdAt)}</td><td><Link className="table-action" to={`/projects/${p.projectId}`}>View</Link></td></tr>)}</tbody></table></div></section>:<EmptyState icon={FolderKanban} title="No projects yet" description="Start by choosing a service and creating a project." action={<Link className="button button-primary button-small" to="/services">Browse Services <ArrowRight size={14}/></Link>}/>}
 </div>
}
