import { useEffect, useState } from 'react'
import { Activity, ArrowLeft, CreditCard, FileText, FolderKanban, History, UploadCloud } from 'lucide-react'
import { Link, NavLink, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../services/api'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import { formatDate, money } from '../../utils/formatters'
import ProjectOverviewTab from './tabs/ProjectOverviewTab'
import ProjectDocumentsTab from './tabs/ProjectDocumentsTab'
import ProjectPaymentsTab from './tabs/ProjectPaymentsTab'
import ProjectActivityTab from './tabs/ProjectActivityTab'

const tabs=[{label:'Overview',suffix:'',icon:FolderKanban},{label:'Documents',suffix:'/documents',icon:FileText},{label:'Payments',suffix:'/payments',icon:CreditCard},{label:'Activity',suffix:'/activity',icon:History}]
export default function ProjectDetailsPage(){
 const {projectId}=useParams();const [project,setProject]=useState(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const navigate=useNavigate()
 async function load(){setLoading(true);setError('');try{const data=await api.get(`/projects/${projectId}`);setProject(data)}catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[projectId])
 if(loading)return <LoadingState label="Loading project details…"/>
 if(error)return <ErrorState message={error} onRetry={load}/>
 if(!project)return null
 return <div className="page-stack">
  <Link to="/projects" className="back-link"><ArrowLeft size={15}/> My Projects</Link>
  <div className="project-title-row"><div><div className="section-eyebrow"><i/> PRJ-{String(project.projectId).padStart(4,'0')}</div><h1>{project.projectName}</h1><p>{project.serviceName||'Service'} · Created {formatDate(project.createdAt)}</p></div><StatusBadge status={project.projectStatus}/></div>
  <div className="project-summary-strip"><div><span>Project Name</span><b>{project.projectName}</b></div><div><span>Service</span><b>{project.serviceName||'—'}</b></div><div><span>Description</span><b>{project.description||'—'}</b></div><div><span>Status</span><StatusBadge status={project.projectStatus}/></div><div><span>Created On</span><b>{formatDate(project.createdAt)}</b></div></div>
  <nav className="project-tabs">{tabs.map(t=><NavLink end={t.suffix==='' } key={t.label} to={`/projects/${projectId}${t.suffix}`} className={({isActive})=>`project-tab ${isActive?'active':''}`}><t.icon size={15}/>{t.label}</NavLink>)}</nav>
  <ProjectTabRouter project={project} onRefresh={load}/>
 </div>
}
function ProjectTabRouter({project,onRefresh}){
 const {projectId}=useParams()
 return <Routes>
  <Route index element={<ProjectOverviewTab project={project}/>}/>
  <Route path="documents" element={<ProjectDocumentsTab project={project}/>}/>
  <Route path="payments" element={<ProjectPaymentsTab project={project}/>}/>
  <Route path="activity" element={<ProjectActivityTab project={project}/>}/>
 </Routes>
}
