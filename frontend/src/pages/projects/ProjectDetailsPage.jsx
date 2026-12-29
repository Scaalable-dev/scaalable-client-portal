import { useEffect, useState } from 'react'
import { Activity, ArrowLeft, CreditCard, FileText, FolderKanban, History, LifeBuoy, MessageSquarePlus, Milestone, UploadCloud } from 'lucide-react'
import { Link, NavLink, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../services/api'
import StatusBadge from '../../components/ui/StatusBadge'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import ErrorBoundary from '../../components/ui/ErrorBoundary'
import ProjectProgressBar from '../../components/ui/ProjectProgressBar'
import { formatDate, money } from '../../utils/formatters'
import ProjectOverviewTab from './tabs/ProjectOverviewTab'
import ProjectMilestonesTab from './tabs/ProjectMilestonesTab'
import ProjectFeedbackTab from './tabs/ProjectFeedbackTab'
import ProjectSupportTab from './tabs/ProjectSupportTab'
import ProjectDocumentsTab from './tabs/ProjectDocumentsTab'
import ProjectPaymentsTab from './tabs/ProjectPaymentsTab'
import ProjectActivityTab from './tabs/ProjectActivityTab'

const tabs = [
  { label: 'Overview', suffix: '', icon: FolderKanban },
  { label: 'Milestones & Analytics', suffix: '/milestones', icon: Milestone },
  { label: 'Feedback & Changes', suffix: '/requests', icon: MessageSquarePlus },
  { label: 'Support & Discussions', suffix: '/support', icon: LifeBuoy },
  { label: 'Documents', suffix: '/documents', icon: FileText },
  { label: 'Payments', suffix: '/payments', icon: CreditCard },
  { label: 'Activity', suffix: '/activity', icon: History }
]
export default function ProjectDetailsPage(){
 const {projectId}=useParams();const [project,setProject]=useState(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const navigate=useNavigate()
 async function load(){setLoading(true);setError('');try{const data=await api.get(`/projects/${projectId}`);setProject(data)}catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[projectId])
 if(loading)return <LoadingState label="Loading project details…"/>
 if(error)return <ErrorState message={error} onRetry={load}/>
 if(!project)return null
 return <div className="page-stack">
  <Link to="/projects" className="back-link"><ArrowLeft size={15}/> My Projects</Link>
  <div className="project-title-row">
    <div>
      <div className="section-eyebrow"><i/> PRJ-{String(project.projectId).padStart(4,'0')}</div>
      <h1>{project.projectName}</h1>
      <p>{project.serviceName||'Service'} · Created {formatDate(project.createdAt)}</p>
    </div>
    <ProjectProgressBar
      compact
      percentage={project.progressPercentage}
      status={project.projectStatus}
      deadline={project.estimatedDeadline}
      completedDetails={project.completedDetails}
      projectName={project.projectName}
      projectId={project.projectId}
    />
  </div>
  <div className="project-summary-strip">
    <div><span>Project Name</span><b>{project.projectName}</b></div>
    <div><span>Service</span><b>{project.serviceName||'—'}</b></div>
    <div><span>Description</span><b>{project.description||'—'}</b></div>
    <div><span>Progress</span><b style={{ color: project.progressPercentage === 100 ? '#16a34a' : 'var(--blue)' }}>{project.progressPercentage ?? 0}%</b></div>
    <div><span>Created On</span><b>{formatDate(project.createdAt)}</b></div>
  </div>
  <nav className="project-tabs">{tabs.map(t=><NavLink end={t.suffix==='' } key={t.label} to={`/projects/${projectId}${t.suffix}`} className={({isActive})=>`project-tab ${isActive?'active':''}`}><t.icon size={15}/>{t.label}</NavLink>)}</nav>
  <ErrorBoundary inline resetKey={projectId}><ProjectTabRouter project={project} onRefresh={load}/></ErrorBoundary>
 </div>
}
function ProjectTabRouter({project,onRefresh}){
 const {projectId}=useParams()
 return <Routes>
  <Route index element={<ProjectOverviewTab project={project} onProjectUpdated={onRefresh}/>}/>
  <Route path="milestones" element={<ProjectMilestonesTab project={project}/>}/>
  <Route path="requests" element={<ProjectFeedbackTab project={project}/>}/>
  <Route path="support" element={<ProjectSupportTab project={project}/>}/>
  <Route path="documents" element={<ProjectDocumentsTab project={project}/>}/>
  <Route path="payments" element={<ProjectPaymentsTab project={project} onProjectUpdated={onRefresh}/>}/>
  <Route path="activity" element={<ProjectActivityTab project={project}/>}/>
  <Route path="*" element={<ProjectOverviewTab project={project} onProjectUpdated={onRefresh}/>}/>
 </Routes>
}
