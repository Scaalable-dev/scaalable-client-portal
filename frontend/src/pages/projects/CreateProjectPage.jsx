import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, CloudUpload, CreditCard, FileText, Lock, ShieldCheck, Zap } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import PageHeader from '../../components/ui/PageHeader'
import FormField from '../../components/forms/FormField'
import { money } from '../../utils/formatters'
import { launchRazorpayCheckout } from '../../utils/razorpay'

export default function CreateProjectPage() {
  const [params] = useSearchParams()
  const [services, setServices] = useState([])
  const [form, setForm] = useState({
    serviceId: params.get('serviceId') || '',
    projectName: '',
    description: '',
    totalAmount: ''
  })
  const [payAdvance, setPayAdvance] = useState(false)
  const [advanceAmount, setAdvanceAmount] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const navigate = useNavigate()
  const toast = useToast()

  useEffect(() => {
    api.get('/services', { public: true })
      .then((d) => setServices(Array.isArray(d) ? d : []))
      .catch((e) => setError(e.message))
  }, [])

  function update(k, v) {
    setForm((old) => ({ ...old, [k]: v }))
    if (k === 'totalAmount') {
      const num = Number(v)
      if (num > 0 && payAdvance && !advanceAmount) {
        setAdvanceAmount(String(Math.round(num * 0.25)))
      }
    }
  }

  function handleAdvanceToggle(checked) {
    setPayAdvance(checked)
    if (checked && form.totalAmount) {
      const num = Number(form.totalAmount)
      if (num > 0 && !advanceAmount) {
        setAdvanceAmount(String(Math.round(num * 0.25)))
      }
    }
  }

  async function submit(e) {
    e.preventDefault()

    const costAmt = Number(form.totalAmount)
    if (!costAmt || costAmt <= 0) {
      setError('Please enter a valid agreed project cost greater than ₹0.')
      return
    }

    if (payAdvance) {
      const advAmt = Number(advanceAmount)
      if (!advAmt || advAmt <= 0) {
        setError('Please enter a valid advance payment amount, or uncheck the advance payment option.')
        return
      }
      if (advAmt > costAmt) {
        setError(`Advance payment cannot exceed the total project cost of ${money(costAmt)}.`)
        return
      }
    }

    setBusy(true)
    setError('')

    try {
      // 1. Create Project
      const p = await api.post('/projects', {
        ...form,
        serviceId: Number(form.serviceId),
        totalAmount: Number(form.totalAmount)
      })
      const id = p.projectId || p.id

      // 2. Upload optional requirements document
      if (file && id) {
        try {
          const data = new FormData()
          data.append('file', file)
          await api.upload(`/projects/${id}/documents`, data)
        } catch (uploadErr) {
          console.warn('Optional file upload failed:', uploadErr)
        }
      }

      // 3. If Advance Payment selected, trigger Razorpay checkout
      const advAmt = Number(advanceAmount)
      if (payAdvance && advAmt > 0 && id) {
        toast('Project created! Opening Razorpay to process advance payment…')
        try {
          const order = await api.post(`/projects/${id}/payments/razorpay/order`, {
            amount: advAmt,
            notes: `Initial advance deposit for ${form.projectName}`
          })

          await launchRazorpayCheckout({
            order,
            onSuccess: async (verifyData) => {
              try {
                await api.post(`/projects/${id}/payments/razorpay/verify`, verifyData)
                toast(`Advance of ${money(advAmt)} paid successfully via Razorpay!`)
                navigate(`/projects/${id}/payments`)
              } catch (verErr) {
                toast('Project created, but advance verification failed: ' + verErr.message)
                navigate(`/projects/${id}`)
              }
            },
            onFailure: (errMsg) => {
              toast('Project created. Advance payment was cancelled or failed.')
              navigate(`/projects/${id}/payments`)
            },
            onDismiss: () => {
              navigate(`/projects/${id}`)
            }
          })
          return
        } catch (payErr) {
          toast('Project created, but could not open Razorpay: ' + payErr.message)
          navigate(`/projects/${id}`)
          return
        }
      }

      toast('Project created successfully.')
      navigate(id ? `/projects/${id}` : '/projects')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const costNumber = Number(form.totalAmount || 0)

  return (
    <div className="page-stack">
      <Link to="/services" className="back-link">
        <ArrowLeft size={15} /> Back to Services
      </Link>
      <PageHeader
        eyebrow="NEW ENGAGEMENT"
        title="Create a New Project"
        subtitle="Book a service and provide project specifications."
      />

      <form className="surface-card project-form" onSubmit={submit}>
        {error && <div className="inline-error">{error}</div>}

        <FormField label="Selected Service">
          <select
            required
            value={form.serviceId}
            onChange={(e) => update('serviceId', e.target.value)}
          >
            <option value="">Choose a service</option>
            {services
              .filter((s) => s.active !== false)
              .map((s) => (
                <option key={s.serviceId} value={s.serviceId}>
                  {s.name}
                </option>
              ))}
          </select>
        </FormField>

        <FormField label="Project Name">
          <input
            required
            value={form.projectName}
            onChange={(e) => update('projectName', e.target.value)}
            placeholder="Enter project name (e.g., E-Commerce Platform Upgrade)"
          />
        </FormField>

        <FormField label="Project Description">
          <textarea
            rows="3"
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            placeholder="Describe your project requirements, scope, and objectives…"
          />
        </FormField>

        <FormField
          label="Agreed Project Cost (₹)"
          hint="Total estimated budget for this service."
        >
          <input
            required
            type="number"
            min="1"
            step="any"
            value={form.totalAmount}
            onChange={(e) => update('totalAmount', e.target.value)}
            placeholder="e.g. 50000"
          />
        </FormField>

        {/* Razorpay Advance Booking Option */}
        {costNumber > 0 && (
          <div className="service-advance-box">
            <div className="advance-header">
              <label className="advance-checkbox-label">
                <input
                  type="checkbox"
                  checked={payAdvance}
                  onChange={(e) => handleAdvanceToggle(e.target.checked)}
                />
                <span className="advance-title">
                  <Zap size={14} fill="#0082f9" color="#0082f9" /> Pay initial advance / booking deposit now via Razorpay
                </span>
              </label>
              <span className="advance-pill">Recommended</span>
            </div>

            {payAdvance && (
              <div className="advance-controls">
                <p className="advance-desc">
                  Kick off your project immediately by paying an upfront advance. Supported methods: UPI (GPay/PhonePe), Credit/Debit Card, Net Banking.
                </p>

                <div className="advance-preset-row">
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => setAdvanceAmount(String(Math.round(costNumber * 0.25)))}
                  >
                    25% Deposit ({money(costNumber * 0.25)})
                  </button>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => setAdvanceAmount(String(Math.round(costNumber * 0.50)))}
                  >
                    50% Milestone ({money(costNumber * 0.50)})
                  </button>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => setAdvanceAmount(String(costNumber))}
                  >
                    100% Full ({money(costNumber)})
                  </button>
                </div>

                <div className="advance-input-wrap">
                  <label className="form-field" style={{ margin: 0, flex: 1 }}>
                    <span>Advance Amount (₹)</span>
                    <input
                      type="number"
                      min="1"
                      max={costNumber}
                      step="any"
                      value={advanceAmount}
                      onChange={(e) => setAdvanceAmount(e.target.value)}
                      placeholder="Enter advance amount"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="form-field">
          <span>Upload Scope / Requirements (Optional)</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label className="file-drop" style={{ flex: 1 }}>
              <CloudUpload size={24} />
              <b>{file ? file.name : 'Choose file or drag and drop'}</b>
              <small>PDF, DOC, DOCX, JPG, PNG (Max 20MB)</small>
              <input
                type="file"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null)
                  e.target.value = ''
                }}
              />
            </label>
            {file && (
              <button
                type="button"
                className="button button-outline button-small"
                style={{ color: '#ef4444' }}
                onClick={() => setFile(null)}
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="form-actions">
          <Link className="button button-outline" to="/services">
            Cancel
          </Link>
          <button className="button button-primary" disabled={busy}>
            {busy ? 'Processing…' : payAdvance ? 'Create Project & Pay Advance' : 'Create Project'} <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </div>
  )
}
