import { useEffect, useState } from 'react'
import { ArrowLeft, Download, FileText, Plus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import { formatDate } from '../../utils/formatters'
import { validateUploadFile } from '../../utils/validators'

export default function DocumentsPage({ admin = false, embedded = false, project: providedProject }) {
  const { user } = useAuth()
  const isReadOnly = admin || user?.role === 'ADMIN'

  const params = useParams()
  const projectId = providedProject?.projectId || params.projectId
  const [project, setProject] = useState(providedProject || null)
  const [projects, setProjects] = useState([])
  const [docs, setDocs] = useState([])
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [uploadError, setUploadError] = useState('')
  const toast = useToast()

  async function load() {
    setLoading(true)
    setError('')
    try {
      const d = await api.get(`/projects/${projectId}/documents`)
      setDocs(Array.isArray(d) ? d : [])
      if (!providedProject) {
        const p = await api.get(`/projects/${projectId}`)
        setProject(p)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (projectId) load()
    else loadProjects()
  }, [projectId])

  async function loadProjects() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get('/projects')
      setProjects(Array.isArray(data) ? data : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function upload(e) {
    e.preventDefault()
    if (!file || isReadOnly) return
    const fileErr = validateUploadFile(file)
    if (fileErr) {
      setUploadError(fileErr)
      toast(fileErr)
      return
    }
    setBusy(true)
    setUploadError('')
    try {
      const data = new FormData()
      data.append('file', file)
      await api.upload(`/projects/${projectId}/documents`, data)
      setFile(null)
      toast('Document uploaded successfully.')
      await load()
    } catch (e) {
      setUploadError(e.message || 'Could not upload document.')
      toast('Upload failed: ' + (e.message || 'Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  async function download(doc) {
    try {
      await api.download(`/projects/${projectId}/documents/${doc.documentId}/download`, doc.fileName)
    } catch (e) {
      toast(e.message || 'Could not download document.')
    }
  }

  if (!projectId) {
    return (
      <div className="page-stack">
        <PageHeader
          eyebrow="PROJECT FILES"
          title="Documents"
          subtitle={
            isReadOnly
              ? 'Choose a project to view and download client documents.'
              : 'Choose a project to upload or download its documents.'
          }
        />
        {error && <ErrorState message={error} onRetry={loadProjects} />}
        {loading ? (
          <LoadingState label="Loading projects…" />
        ) : projects.length ? (
          <div className="project-picker-grid">
            {projects.map(p => (
              <Link
                className="project-picker-card"
                key={p.projectId}
                to={isReadOnly ? `/admin/projects/${p.projectId}/documents` : `/projects/${p.projectId}/documents`}
              >
                <span className="project-picker-icon">
                  <FileText size={20} />
                </span>
                <span className="project-picker-copy">
                  <b>{p.projectName}</b>
                  <small>{p.companyName ? `${p.companyName} · ` : ''}{p.serviceName || 'Project documents'} · {p.projectStatus || '—'}</small>
                </span>
                <Download size={17} />
              </Link>
            ))}
          </div>
        ) : (
          !error && (
            <EmptyState
              icon={FileText}
              title="No projects available"
              description="Documents are managed inside each project."
              action={
                <Link className="button button-primary" to={isReadOnly ? '/admin/projects' : '/projects'}>
                  View projects
                </Link>
              }
            />
          )
        )}
      </div>
    )
  }

  const uploadAction = !isReadOnly ? (
    <label className="button button-primary file-button">
      <Plus size={16} /> Upload Document
      <input type="file" onChange={e => { setFile(e.target.files?.[0] || null); e.target.value = '' }} />
    </label>
  ) : null

  return (
    <div className={embedded ? 'embedded-page' : 'page-stack'}>
      {!embedded && (
        <>
          <Link
            className="back-link"
            to={isReadOnly ? `/admin/projects/${projectId}` : `/projects/${projectId}`}
          >
            <ArrowLeft size={15} /> {project?.projectName || 'Project'}
          </Link>
          <PageHeader
            eyebrow="PROJECT FILES"
            title="Project Documents"
            subtitle={
              isReadOnly
                ? `Review and download documents uploaded for ${project?.projectName || 'this project'}.`
                : `Upload and view documents for ${project?.projectName || 'this project'}.`
            }
            actions={uploadAction}
          />
        </>
      )}

      {error && <ErrorState message={error} onRetry={load} />}

      {embedded && (
        <div className="embedded-toolbar">
          <div>
            <h2>Project Documents</h2>
            <p>
              {isReadOnly
                ? 'Review and download uploaded documents for this project.'
                : 'Upload and view documents for this project.'}
            </p>
          </div>
          {!isReadOnly && (
            <label className="button button-primary file-button">
              <Plus size={15} /> Upload Document
              <input type="file" onChange={e => { setFile(e.target.files?.[0] || null); e.target.value = '' }} />
            </label>
          )}
        </div>
      )}

      {!isReadOnly && uploadError && (
        <div className="inline-error" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span>{uploadError}</span>
          <button type="button" onClick={() => setUploadError('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
        </div>
      )}

      {!isReadOnly && file && (
        <form className="selected-file-row" onSubmit={upload}>
          <FileText size={17} />
          <span>{file.name}</span>
          <button className="button button-primary button-small" disabled={busy}>
            {busy ? 'Uploading…' : 'Upload selected file'}
          </button>
          <button type="button" className="plain-button" onClick={() => setFile(null)}>
            Cancel
          </button>
        </form>
      )}

      {loading ? (
        <LoadingState label="Loading documents…" />
      ) : docs.length ? (
        <section className="surface-card table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>FILE NAME</th>
                  <th>UPLOADED BY</th>
                  <th>UPLOAD DATE</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {docs.map(d => (
                  <tr key={d.documentId}>
                    <td>
                      <div className="file-cell">
                        <span>
                          <FileText size={17} />
                        </span>
                        <b>{d.fileName}</b>
                      </div>
                    </td>
                    <td>{d.uploadedBy || '—'}</td>
                    <td>{formatDate(d.uploadDate)}</td>
                    <td>
                      <button className="table-action download-action" onClick={() => download(d)}>
                        <Download size={14} /> Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <EmptyState
          icon={FileText}
          title="No documents uploaded"
          description={
            isReadOnly
              ? 'No documents have been uploaded by the client for this project yet.'
              : 'Project requirements, agreements and deliverables will appear here.'
          }
          action={
            !isReadOnly ? (
              <label className="button button-primary file-button">
                <Plus size={15} /> Upload first document
                <input type="file" onChange={e => setFile(e.target.files?.[0] || null)} />
              </label>
            ) : null
          }
        />
      )}
    </div>
  )
}
