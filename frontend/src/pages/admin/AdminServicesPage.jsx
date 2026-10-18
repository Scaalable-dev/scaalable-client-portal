import { useEffect,useState } from 'react'
import { BriefcaseBusiness, Plus, X } from 'lucide-react'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import { Link } from 'react-router-dom'

export default function AdminServicesPage(){
 const [services,setServices]=useState([]),[showForm,setShowForm]=useState(false),[form,setForm]=useState({name:'',description:'',active:true}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');const toast=useToast()
 async function load(){setLoading(true);setError('');try{const d=await api.get('/admin/services');setServices(Array.isArray(d)?d:[])}catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[])
 async function create(e){e.preventDefault();setBusy(true);setError('');try{await api.post('/admin/services',form);setForm({name:'',description:'',active:true});setShowForm(false);toast('Service created.');await load()}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <div className="page-stack"><PageHeader eyebrow="SERVICE CATALOGUE" title="Manage Services" subtitle="Create and maintain services available to clients." actions={<button className="button button-primary" onClick={()=>setShowForm(v=>!v)}><Plus size={16}/> Add Service</button>}/>
 {showForm&&<form className="surface-card admin-form" onSubmit={create}><div className="card-heading"><div><h2>Add a Service</h2><p>Service details shown in the public catalogue.</p></div><button type="button" className="icon-button" onClick={()=>setShowForm(false)}><X size={16}/></button></div>{error&&<div className="inline-error">{error}</div>}<div className="form-two"><label className="form-field"><span>Service Name</span><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label className="form-field"><span>Description</span><input value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label></div><label className="checkbox-field"><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/> Active service</label><button className="button button-primary" disabled={busy}>{busy?'Saving…':'Save Service'}</button></form>}
 {error&&!showForm&&<ErrorState message={error} onRetry={load}/>}
 {loading?<LoadingState/>:services.length?<section className="surface-card table-card"><div className="table-wrap"><table className="data-table"><thead><tr><th>SERVICE NAME</th><th>DESCRIPTION</th><th>PROJECTS</th><th>STATUS</th></tr></thead><tbody>{services.map(s=><tr key={s.serviceId}><td><b className="table-primary">{s.name}</b></td><td>{s.description||'—'}</td><td>{s.projectCount??'—'}</td><td><span className={`status-badge ${s.active===false?'tone-failed':'tone-success'}`}><i/>{s.active===false?'Inactive':'Active'}</span></td></tr>)}</tbody></table></div></section>:<EmptyState icon={BriefcaseBusiness} title="No services yet" description="Add a service to make it available to clients."/>}</div>
}
