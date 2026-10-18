import { LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import PageHeader from '../../components/ui/PageHeader'
import { initials } from '../../utils/formatters'

export default function AccountPage(){
 const {user,logout}=useAuth();const navigate=useNavigate()
 return <div className="page-stack"><PageHeader eyebrow="YOUR ACCOUNT" title="Profile" subtitle="Account information and sign-in details."/><section className="surface-card account-card"><div className="account-avatar">{initials(user?.companyName||user?.email)}</div><div className="account-title"><h2>{user?.companyName||'Client Portal user'}</h2><p>{user?.email}</p></div><div className="account-fields"><div><span>Company / display name</span><b>{user?.companyName||'—'}</b></div><div><span>Email address</span><b>{user?.email}</b></div><div><span>Account type</span><b>{user?.role||'CLIENT'}</b></div><div><span>Account security</span><b><ShieldCheck size={15}/> Authenticated</b></div></div><button className="button button-outline" onClick={()=>{logout();navigate('/login')}}><LogOut size={16}/> Sign out</button></section></div>
}
