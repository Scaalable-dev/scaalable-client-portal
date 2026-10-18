import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CloudUpload, FileText } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import FormField from '../../components/forms/FormField'

export default function CreateProjectPage(){
 const [params]=useSearchParams();const [services,setServices]=useState([]);const [form,setForm]=useState({serviceId:params.get('serviceId')||'',projectName:'',description:'',totalAmount:''});const [file,setFile]=useState(null);const [busy,setBusy]=useState(false);const [error,setError]=useState('')
 const navigate=useNavigate(),toast=useToast()
 useEffect(()=>{api.get('/services',{public:true}).then(d=>setServices(Array.isArray(d)?d:[])).catch(e=>setError(e.message))},[])
 function update(k,v){setForm(old=>({...old,[k]:v}))}
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{const p=await api.post('/projects',{...form,serviceId:Number(form.serviceId),totalAmount:Number(form.totalAmount)});const id=p.projectId||p.id;if(file&&id){const data=new FormData();data.append('file',file);await api.upload(`/projects/${id}/documents`,data)}toast('Project created successfully.');navigate(id?`/projects/${id}`:'/projects')}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <div className="page-stack"><Link to="/services" className="back-link"><ArrowLeft size={15}/> Back to Services</Link><PageHeader eyebrow="NEW ENGAGEMENT" title="Create a New Project" subtitle="Book a service and provide project details."/>
 <form className="surface-card project-form" onSubmit={submit}>{error&&<div className="inline-error">{error}</div>}
 <FormField label="Selected Service"><select required value={form.serviceId} onChange={e=>update('serviceId',e.target.value)}><option value="">Choose a service</option>{services.filter(s=>s.active!==false).map(s=><option key={s.serviceId} value={s.serviceId}>{s.name}</option>)}</select></FormField>
 <FormField label="Project Name"><input required value={form.projectName} onChange={e=>update('projectName',e.target.value)} placeholder="Enter project name"/></FormField>
 <FormField label="Project Description"><textarea rows="4" value={form.description} onChange={e=>update('description',e.target.value)} placeholder="Describe your project requirements…"/></FormField>
 <FormField label="Estimated Project Cost (₹)" hint="This is the agreed project cost. Payment is not collected on this form."><input required type="number" min="0" step=".01" value={form.totalAmount} onChange={e=>update('totalAmount',e.target.value)} placeholder="Enter project cost"/></FormField>
 <div className="form-field"><span>Upload Requirements (Optional)</span><label className="file-drop"><CloudUpload size={24}/><b>{file?file.name:'Choose file or drag and drop'}</b><small>PDF, DOC, DOCX, JPG, PNG (Max 10MB)</small><input type="file" onChange={e=>setFile(e.target.files?.[0]||null)}/></label></div>
 <div className="form-actions"><Link className="button button-outline" to="/services">Cancel</Link><button className="button button-primary" disabled={busy}>{busy?'Creating…':'Create Project'} <ArrowRight size={16}/></button></div>
 </form></div>
}
