import PaymentsPage from '../../payments/PaymentsPage'
export default function ProjectPaymentsTab({ project, onProjectUpdated }) {
  return <PaymentsPage embedded project={project} onProjectUpdated={onProjectUpdated} />
}
