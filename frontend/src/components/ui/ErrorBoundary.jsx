import { Component } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected interface error occurred.'
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && this.props.resetKey !== prevProps.resetKey) {
      this.setState({ hasError: false, message: '' })
    }
  }

  componentDidCatch(error, info) {
    console.error('Uncaught UI ErrorBoundary exception:', error, info)
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' })
    if (!this.props.inline) {
      window.location.assign('/')
    }
  }

  render() {
    if (this.state.hasError) {
      const containerStyle = this.props.inline
        ? { display: 'grid', placeItems: 'center', padding: '32px 16px' }
        : { minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', background: '#f8fafc' }
      return (
        <div style={containerStyle}>
          <div
            className="surface-card"
            style={{
              maxWidth: '460px',
              width: '100%',
              padding: '28px',
              textAlign: 'center',
              display: 'grid',
              gap: '14px',
              justifyItems: 'center'
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              <AlertTriangle size={24} />
            </div>
            <h2 style={{ margin: 0, fontSize: '19px', color: '#0f172a' }}>
              Something went wrong
            </h2>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#64748b', lineHeight: 1.5 }}>
              {this.state.message}
            </p>
            <button type="button" className="button button-primary" onClick={this.handleReload}>
              <RefreshCw size={15} /> Reload Portal
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
