import { History } from 'lucide-react'
import EmptyState from '../../../components/ui/EmptyState'
import { formatDate } from '../../../utils/formatters'
export default function ProjectActivityTab({project}) {
 return <section className="surface-card"><div className="card-heading"><div><h2>Project Activity</h2><p>Timeline of available project information.</p></div><History size={18}/></div><div className="activity-timeline"><div className="timeline-entry"><span className="timeline-dot"/><div><b>Project created</b><p>{project.projectName} was added to your workspace.</p><small>{formatDate(project.createdAt)}</small></div></div><div className="timeline-entry"><span className="timeline-dot"/><div><b>Current status: {String(project.projectStatus||'PENDING').replaceAll('_',' ')}</b><p>For further updates, check this project again later.</p><small>Current status</small></div></div></div></section>
}
