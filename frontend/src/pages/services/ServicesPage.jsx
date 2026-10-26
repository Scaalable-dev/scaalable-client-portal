import { useEffect, useState } from 'react'
import { ArrowRight, BriefcaseBusiness, Globe, Palette, Smartphone, Megaphone, Search, Layout, PenTool, Cpu, Code2, TrendingUp, LifeBuoy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api'
import PageHeader from '../../components/ui/PageHeader'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'

function getServiceIcon(name) {
  const n = (name || '').toLowerCase()
  if (n.includes('website') || n.includes('web development')) return Layout
  if (n.includes('ui/ux') || n.includes('design')) return PenTool
  if (n.includes('search engine') || n.includes('seo')) return Search
  if (n.includes('ai') || n.includes('automation')) return Cpu
  if (n.includes('software')) return Code2
  if (n.includes('growth') || n.includes('marketing')) return TrendingUp
  if (n.includes('it support') || n.includes('managed') || n.includes('support')) return LifeBuoy
  if (n.includes('mobile') || n.includes('app')) return Smartphone
  return Globe
}

export default function ServicesPage(){
 const [services,setServices]=useState([]),[query,setQuery]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState('')
 async function load(){setLoading(true);setError('');try{const data=await api.get('/services',{public:true});setServices(Array.isArray(data)?data:[])}catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[])
 const filtered=services.filter(s=>`${s.name} ${s.description||''}`.toLowerCase().includes(query.toLowerCase()))
 return <div className="page-stack"><PageHeader eyebrow="WHAT WE DO" title="Our Services" subtitle="Choose a service to create a new project."/>
 <div className="toolbar-row"><label className="search-input"><Search size={17}/><input placeholder="Search services…" value={query} onChange={e=>setQuery(e.target.value)}/></label><span className="muted-count">{filtered.length} services</span></div>
 {error&&<ErrorState message={error} onRetry={load}/>}
 {loading?<LoadingState label="Loading services…"/>:filtered.length?<div className="services-grid">{filtered.map((s,i)=>{const Icon=getServiceIcon(s.name);return <article className="service-card" key={s.serviceId}><div className={`service-art service-color-${i%4}`}><Icon size={24}/></div><h3>{s.name}</h3><p>{s.description||'Get in touch with our team to discuss this service.'}</p><Link className="button button-primary button-small" to={`/projects/new?serviceId=${s.serviceId}`}>Book Service <ArrowRight size={14}/></Link></article>})}</div>:<EmptyState icon={BriefcaseBusiness} title="No services found" description="Try changing your search or check back later."/>}
 <div className="notice-strip"><BriefcaseBusiness size={18}/><span>Every service booking creates a separate project, with its own documents and payment history.</span></div>
 </div>
}
