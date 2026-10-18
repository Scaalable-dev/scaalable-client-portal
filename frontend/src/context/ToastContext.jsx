import { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    window.clearTimeout(window.__cpToastTimer)
    window.__cpToastTimer = window.setTimeout(() => setToast(null), 3600)
  }, [])
  return <ToastContext.Provider value={showToast}>
    {children}
    {toast && <div className={`toast toast-${toast.type}`} role="status">
      {toast.type === 'success' ? <CheckCircle2 size={18}/> : <Info size={18}/>}
      <span>{toast.message}</span>
      <button onClick={() => setToast(null)} aria-label="Dismiss"><X size={15}/></button>
    </div>}
  </ToastContext.Provider>
}
export function useToast() {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside ToastProvider')
  return value
}
