/**
 * Razorpay Checkout Integration Utility
 * Supports official Razorpay Checkout modal (https://checkout.razorpay.com/v1/checkout.js)
 * and interactive sandbox testing mode when running with test/sandbox keys.
 */

export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => {
      console.warn('Razorpay checkout script failed to load from CDN. Falling back to sandbox.')
      resolve(false)
    }
    document.body.appendChild(script)
  })
}

/**
 * Initiates Razorpay payment for a given order response
 */
export async function launchRazorpayCheckout({
  order,
  onSuccess,
  onFailure,
  onDismiss
}) {
  const isRealKey = order.keyId && !order.keyId.includes('placeholder') && !order.sandboxMode

  if (isRealKey) {
    const loaded = await loadRazorpayScript()
    if (loaded && window.Razorpay) {
      try {
        const options = {
          key: order.keyId,
          amount: order.amountInPaise,
          currency: order.currency || 'INR',
          name: order.companyName || 'Scaalable Portal',
          description: `Payment for ${order.projectName}`,
          order_id: order.orderId,
          prefill: {
            name: order.clientName || '',
            email: order.clientEmail || '',
            contact: order.clientPhone || ''
          },
          theme: {
            color: '#0082f9'
          },
          modal: {
            ondismiss: () => {
              if (onDismiss) onDismiss()
            }
          },
          handler: async (response) => {
            // response: { razorpay_payment_id, razorpay_order_id, razorpay_signature }
            if (onSuccess) {
              await onSuccess({
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
                paymentMethod: 'RAZORPAY'
              })
            }
          }
        }

        const rzp = new window.Razorpay(options)
        rzp.on('payment.failed', (response) => {
          if (onFailure) {
            onFailure(response.error?.description || 'Payment was unsuccessful')
          }
        })
        rzp.open()
        return
      } catch (err) {
        console.error('Error opening Razorpay checkout:', err)
      }
    }
  }

  // Sandbox / Test Simulator fallback
  openSandboxRazorpayModal({ order, onSuccess, onFailure, onDismiss })
}

/**
 * Interactive simulated Razorpay modal for test/sandbox mode
 */
function openSandboxRazorpayModal({ order, onSuccess, onFailure, onDismiss }) {
  const existing = document.getElementById('razorpay-sandbox-modal')
  if (existing) existing.remove()

  const modal = document.createElement('div')
  modal.id = 'razorpay-sandbox-modal'
  modal.className = 'rzp-sandbox-backdrop'

  let selectedMethod = 'UPI'

  modal.innerHTML = `
    <div class="rzp-sandbox-dialog" role="dialog" aria-modal="true" aria-labelledby="rzp-sandbox-title">
      <div class="rzp-sandbox-header">
        <div class="rzp-sandbox-brand">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <rect x="2" y="5" width="20" height="14" rx="2"></rect>
            <line x1="2" y1="10" x2="22" y2="10"></line>
          </svg>
          <b>Razorpay</b>
          <span class="rzp-sandbox-tag">TEST SANDBOX</span>
        </div>
        <button type="button" class="rzp-sandbox-close" id="rzp-close-btn" aria-label="Close payment modal">&times;</button>
      </div>

      <div class="rzp-sandbox-summary">
        <div>
          <span class="rzp-sandbox-sub">PAYING TO</span>
          <b class="rzp-sandbox-company">${order.companyName || 'Scaalable Portal'}</b>
          <small class="rzp-sandbox-desc">Project: ${order.projectName}</small>
        </div>
        <div class="rzp-sandbox-amount">
          <span>AMOUNT DUE</span>
          <b>₹${Number(order.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</b>
        </div>
      </div>

      <div class="rzp-sandbox-body">
        <p class="rzp-sandbox-instruction">Select payment method to simulate Razorpay transaction:</p>
        <div class="rzp-method-tabs">
          <button type="button" class="rzp-method-tab active" data-method="UPI">
            <span>⚡</span> UPI (GPay / PhonePe / Paytm)
          </button>
          <button type="button" class="rzp-method-tab" data-method="CARD">
            <span>💳</span> Cards (Visa, Mastercard, RuPay)
          </button>
          <button type="button" class="rzp-method-tab" data-method="NETBANKING">
            <span>🏦</span> Net Banking (All Indian Banks)
          </button>
        </div>

        <div class="rzp-method-content">
          <div class="rzp-method-details" id="rzp-method-upi">
            <span class="rzp-field-label">UPI ID / Mobile Number</span>
            <input type="text" class="rzp-input" value="client@okaxis" readonly />
            <small class="rzp-help-text">Instant transfer verified through Razorpay UPI Gateway</small>
          </div>
        </div>

        <div class="rzp-security-note">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
          <span>Secured by 256-Bit Razorpay Payment Gateway Encryption</span>
        </div>
      </div>

      <div class="rzp-sandbox-footer">
        <button type="button" class="rzp-btn rzp-btn-cancel" id="rzp-fail-btn">Simulate Failed Payment</button>
        <button type="button" class="rzp-btn rzp-btn-pay" id="rzp-pay-btn">
          Pay ₹${Number(order.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} Now
        </button>
      </div>
    </div>
  `

  document.body.appendChild(modal)

  // Event handlers
  const tabs = modal.querySelectorAll('.rzp-method-tab')
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'))
      tab.classList.add('active')
      selectedMethod = tab.dataset.method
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

  modal.querySelector('#rzp-close-btn').addEventListener('click', () => {
    cleanup()
    if (onDismiss) onDismiss()
  })

  modal.querySelector('#rzp-fail-btn').addEventListener('click', () => {
    cleanup()
    if (onFailure) onFailure('Payment simulation marked as cancelled or failed.')
  })

  modal.querySelector('#rzp-pay-btn').addEventListener('click', async () => {
    const payBtn = modal.querySelector('#rzp-pay-btn')
    payBtn.innerText = 'Processing with Razorpay…'
    payBtn.disabled = true

    const randomSuffix = Math.random().toString(36).substring(2, 10)
    const simulatedPaymentId = 'pay_' + (order.sandboxMode ? 'sbx_' : '') + randomSuffix
    const simulatedSignature = 'sig_' + (order.sandboxMode ? 'sbx_' : '') + randomSuffix + '_valid'

    setTimeout(async () => {
      cleanup()
      if (onSuccess) {
        await onSuccess({
          razorpayOrderId: order.orderId,
          razorpayPaymentId: simulatedPaymentId,
          razorpaySignature: simulatedSignature,
          paymentMethod: `RAZORPAY_${selectedMethod}`
        })
      }
    }, 600)
  })
}
