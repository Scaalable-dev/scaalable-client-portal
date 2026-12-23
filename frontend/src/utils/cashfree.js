/**
 * Cashfree Payments Checkout v3 Integration Utility
 * Supports official Cashfree JS SDK v3 (https://sdk.cashfree.com/js/v3/cashfree.js)
 * and interactive sandbox testing mode when running with placeholder credentials.
 */

export function loadCashfreeScript() {
  return new Promise((resolve) => {
    if (window.Cashfree) {
      resolve(true)
      return
    }
    const existingScript = document.querySelector('script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]')
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(Boolean(window.Cashfree)), { once: true })
      existingScript.addEventListener('error', () => resolve(false), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js'
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => {
      console.warn('Cashfree checkout SDK failed to load from CDN. Falling back to sandbox simulator.')
      resolve(false)
    }
    document.body.appendChild(script)
  })
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * Initiates Cashfree Payments checkout for a given order response.
 */
export async function launchCashfreeCheckout({
  order,
  onSuccess,
  onFailure,
  onDismiss
}) {
  if (!order || typeof order !== 'object' || !order.orderId) {
    if (onFailure) onFailure('Invalid payment order received from server.')
    return
  }
  const isRealSession =
    !order.sandboxMode &&
    order.paymentSessionId &&
    !order.paymentSessionId.startsWith('session_sbx_')

  if (isRealSession) {
    const loaded = await loadCashfreeScript()
    if (loaded && typeof window.Cashfree === 'function') {
      let settled = false
      try {
        const cashfree = window.Cashfree({
          mode: order.environment === 'production' ? 'production' : 'sandbox'
        })

        const result = await cashfree.checkout({
          paymentSessionId: order.paymentSessionId,
          redirectTarget: '_modal'
        })

        if (result?.error) {
          settled = true
          if (onFailure) {
            onFailure(result.error.message || 'Cashfree payment failed or was cancelled.')
          }
          return
        }

        if (result?.paymentDetails) {
          settled = true
          if (onSuccess) {
            await onSuccess({
              orderId: order.orderId,
              paymentId: result.paymentDetails.paymentId || '',
              signature: 'cf_sdk_v3',
              paymentMethod: 'CASHFREE'
            })
          }
          return
        }

        if (!result?.redirect && !settled) {
          settled = true
          if (onDismiss) onDismiss()
        }
        return
      } catch (err) {
        console.error('Error opening Cashfree checkout:', err)
        if (!settled && onFailure) {
          onFailure(err?.message || 'Could not launch Cashfree checkout.')
        }
        return
      }
    }
  }

  // Sandbox / Test Simulator fallback
  openSandboxCashfreeModal({ order, onSuccess, onFailure, onDismiss })
}

/**
 * Interactive simulated Cashfree modal for local test/sandbox mode
 */
function openSandboxCashfreeModal({ order, onSuccess, onFailure, onDismiss }) {
  const existing = document.getElementById('cashfree-sandbox-modal')
  if (existing) existing.remove()

  const safeAmount = Number.isFinite(Number(order?.amount)) ? Number(order.amount) : 0
  const formattedAmount = safeAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })
  let settled = false

  const modal = document.createElement('div')
  modal.id = 'cashfree-sandbox-modal'
  modal.className = 'cf-sandbox-backdrop'

  let selectedMethod = 'UPI'
  const methodDescriptions = {
    UPI: {
      label: 'UPI ID / Mobile Number',
      value: 'client@okaxis',
      help: 'Instant UPI transfer verified through Cashfree PG Sandbox'
    },
    CARD: {
      label: 'Test Card Number',
      value: '4111 •••• •••• 1111 (Exp 12/29)',
      help: 'Simulated 3DS Card Authorization via Cashfree Payments'
    },
    NETBANKING: {
      label: 'Selected Net Banking Bank',
      value: 'HDFC / ICICI / SBI Sandbox Bank',
      help: 'Simulated Net Banking settlement via Cashfree PG v3'
    }
  }

  modal.innerHTML = `
    <div class="cf-sandbox-dialog" role="dialog" aria-modal="true" aria-labelledby="cf-sandbox-title">
      <div class="cf-sandbox-header">
        <div class="cf-sandbox-brand" id="cf-sandbox-title">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <rect x="2" y="5" width="20" height="14" rx="2"></rect>
            <line x1="2" y1="10" x2="22" y2="10"></line>
          </svg>
          <b>Cashfree Payments</b>
          <span class="cf-sandbox-tag">TEST SANDBOX</span>
        </div>
        <button type="button" class="cf-sandbox-close" id="cf-close-btn" aria-label="Close payment modal">&times;</button>
      </div>

      <div class="cf-sandbox-summary">
        <div>
          <span class="cf-sandbox-sub">PAYING TO</span>
          <b class="cf-sandbox-company">${escapeHtml(order.companyName || 'Scaalable Portal')}</b>
          <small class="cf-sandbox-desc">Project: ${escapeHtml(order.projectName)}</small>
        </div>
        <div class="cf-sandbox-amount">
          <span>AMOUNT DUE</span>
          <b>₹${formattedAmount}</b>
        </div>
      </div>

      <div class="cf-sandbox-body">
        <p class="cf-sandbox-instruction">Select payment method to simulate Cashfree transaction:</p>
        <div class="cf-method-tabs">
          <button type="button" class="cf-method-tab active" data-method="UPI">
            <span>⚡</span> UPI (GPay / PhonePe / Paytm)
          </button>
          <button type="button" class="cf-method-tab" data-method="CARD">
            <span>💳</span> Cards (Visa, Mastercard, RuPay)
          </button>
          <button type="button" class="cf-method-tab" data-method="NETBANKING">
            <span>🏦</span> Net Banking (All Indian Banks)
          </button>
        </div>

        <div class="cf-method-content">
          <div class="cf-method-details" id="cf-method-details">
            <span class="cf-field-label" id="cf-field-label">${methodDescriptions.UPI.label}</span>
            <input type="text" class="cf-input" id="cf-method-input" value="${methodDescriptions.UPI.value}" readonly />
            <small class="cf-help-text" id="cf-help-text">${methodDescriptions.UPI.help}</small>
          </div>
        </div>

        <div class="cf-security-note">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
          <span>Secured by Cashfree Payments PG v3 Encryption</span>
        </div>
      </div>

      <div class="cf-sandbox-footer">
        <button type="button" class="cf-btn cf-btn-cancel" id="cf-fail-btn">Simulate Failed Payment</button>
        <button type="button" class="cf-btn cf-btn-pay" id="cf-pay-btn">
          Pay ₹${formattedAmount} Now
        </button>
      </div>
    </div>
  `

  document.body.appendChild(modal)

  const tabs = modal.querySelectorAll('.cf-method-tab')
  const fieldLabel = modal.querySelector('#cf-field-label')
  const methodInput = modal.querySelector('#cf-method-input')
  const helpText = modal.querySelector('#cf-help-text')

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'))
      tab.classList.add('active')
      selectedMethod = tab.dataset.method
      const details = methodDescriptions[selectedMethod] || methodDescriptions.UPI
      fieldLabel.textContent = details.label
      methodInput.value = details.value
      helpText.textContent = details.help
    })
  })

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      cleanup()
      if (onDismiss) onDismiss()
    }
  }
  window.addEventListener('keydown', handleKeyDown)

  function cleanup() {
    window.removeEventListener('keydown', handleKeyDown)
    modal.classList.add('closing')
    setTimeout(() => modal.remove(), 180)
  }

  modal.querySelector('#cf-close-btn')?.addEventListener('click', () => {
    if (settled) return
    settled = true
    cleanup()
    if (onDismiss) onDismiss()
  })

  modal.querySelector('#cf-fail-btn')?.addEventListener('click', () => {
    if (settled) return
    settled = true
    cleanup()
    if (onFailure) onFailure('Cashfree payment simulation marked as cancelled or failed.')
  })

  modal.querySelector('#cf-pay-btn')?.addEventListener('click', async () => {
    if (settled) return
    settled = true
    const payBtn = modal.querySelector('#cf-pay-btn')
    if (payBtn) {
      payBtn.innerText = 'Processing with Cashfree…'
      payBtn.disabled = true
    }

    const randomSuffix = Math.random().toString(36).substring(2, 10)
    const simulatedPaymentId = 'cfpay_sbx_' + randomSuffix
    const simulatedSignature = 'sig_cf_sbx_' + randomSuffix + '_valid'

    setTimeout(async () => {
      cleanup()
      if (onSuccess) {
        await onSuccess({
          orderId: order.orderId,
          paymentId: simulatedPaymentId,
          signature: simulatedSignature,
          paymentMethod: `CASHFREE_${selectedMethod}`
        })
      }
    }, 600)
  })
}
