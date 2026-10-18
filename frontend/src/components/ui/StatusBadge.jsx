import { statusLabel, statusTone } from '../../utils/formatters'
export default function StatusBadge({ status }) {
  return <span className={`status-badge tone-${statusTone(status)}`}><i/>{statusLabel(status)}</span>
}
