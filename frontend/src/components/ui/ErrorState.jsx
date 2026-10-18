import { AlertCircle, RefreshCw } from 'lucide-react'
export default function ErrorState({ message, onRetry }) {
  return <div className="error-state"><AlertCircle size={22}/><b>Something went wrong</b><p>{message}</p>{onRetry && <button className="button button-outline" onClick={onRetry}><RefreshCw size={15}/> Try again</button>}</div>
}
