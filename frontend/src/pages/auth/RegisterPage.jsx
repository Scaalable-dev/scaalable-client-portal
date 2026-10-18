import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const initial = { companyName:'', companyAddress:'', city:'', phone:'', email:'', password:'' }
export default function RegisterPage() {
  const [form,setForm]=useState(initial); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [success,setSuccess]=useState(false)
  const {register}=useAuth(); const navigate=useNavigate()
  const update=(key,value)=>setForm(old=>({...old,[key]:value}))
  async function submit(e){e.preventDefault();setBusy(true);setError('');try{await register(form);setSuccess(true)}catch(e){setError(e.message)}finally{setBusy(false)}}
  if(success) return <div className="auth-card success-card"><div className="success-icon"><CheckCircle2 size={26}/></div><h2>Account created</h2><p className="auth-subtitle">Your registration was successful. Sign in to continue to your workspace.</p><button className="button button-primary auth-submit" onClick={()=>navigate('/login')}>Continue to login <ArrowRight size={17}/></button></div>
  return <div className="auth-card auth-card-register"><div className="auth-card-icon"><Building2 size={21}/></div><h2>Create your account</h2><p className="auth-subtitle">Register to book services and manage your projects.</p>{error&&<div className="inline-error">{error}</div>}
    <form className="auth-fields" onSubmit={submit}>
      <label className="form-field"><span>Company name</span><input required value={form.companyName} onChange={e=>update('companyName',e.target.value)} placeholder="Enter company name"/></label>
      <label className="form-field"><span>Company address</span><input required value={form.companyAddress} onChange={e=>update('companyAddress',e.target.value)} placeholder="Enter address"/></label>
      <div className="form-two"><label className="form-field"><span>City</span><input required value={form.city} onChange={e=>update('city',e.target.value)} placeholder="Enter city"/></label><label className="form-field"><span>Phone number</span><input required value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="Enter phone number"/></label></div>
      <label className="form-field"><span>Email address</span><input required type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="Enter email"/></label>
      <label className="form-field"><span>Password</span><input required minLength={8} type="password" value={form.password} onChange={e=>update('password',e.target.value)} placeholder="At least 8 characters"/></label>
      <button className="button button-primary auth-submit" disabled={busy}>{busy?'Registering…':'Register'}<ArrowRight size={17}/></button>
    </form><div className="auth-bottom">Already have an account? <Link to="/login">Login</Link></div>
  </div>
}
