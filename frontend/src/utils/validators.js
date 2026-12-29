export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
export const PHONE_DIGITS_REGEX = /^[0-9]{10,15}$/
export const OPTIONAL_PHONE_REGEX = /^\+?[0-9\s-]{7,20}$/
export const CITY_REGEX = /^[A-Za-z\s.'-]+$/
export const PASSWORD_STRENGTH_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,100}$/
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
export const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'txt', 'csv', 'xls', 'xlsx',
  'png', 'jpg', 'jpeg', 'webp', 'zip'
])

export function isValidEmail(value) {
  return EMAIL_REGEX.test(String(value || '').trim())
}

export function isValidPhoneDigits(value) {
  return PHONE_DIGITS_REGEX.test(String(value || '').trim())
}

export function isValidOptionalPhone(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return true
  return OPTIONAL_PHONE_REGEX.test(trimmed)
}

export function isValidCurrencyAmount(value, { min = 1, max = 100000000 } = {}) {
  const raw = String(value ?? '').trim()
  if (!raw || !/^\d+(\.\d{1,2})?$/.test(raw)) return false
  const num = Number(raw)
  return Number.isFinite(num) && num >= min && num <= max
}

export function validateUploadFile(file) {
  if (!file) return ''
  if (file.size === 0) {
    return 'Uploaded file is empty.'
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Maximum allowed file size is 20 MB.'
  }
  const name = String(file.name || '').trim()
  const dotIdx = name.lastIndexOf('.')
  const ext = dotIdx >= 0 && dotIdx < name.length - 1 ? name.slice(dotIdx + 1).toLowerCase() : ''
  if (!ext || !ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    return 'Unsupported file type. Allowed: PDF, DOC, DOCX, TXT, CSV, XLS, XLSX, PNG, JPG, WEBP, ZIP.'
  }
  return ''
}

export function validateLoginForm({ email, password }) {
  const errors = {}
  const trimmedEmail = String(email || '').trim()
  if (!trimmedEmail) {
    errors.email = 'Email address is required.'
  } else if (!isValidEmail(trimmedEmail)) {
    errors.email = 'Enter a valid email address (e.g. name@company.com).'
  }
  if (!String(password || '').trim()) {
    errors.password = 'Password is required.'
  }
  return errors
}

export function validateRegisterForm(form, { passwordOptional = false } = {}) {
  const errors = {}
  const companyName = String(form.companyName || '').trim()
  const companyAddress = String(form.companyAddress || '').trim()
  const city = String(form.city || '').trim()
  const phone = String(form.phone || '').trim()
  const email = String(form.email || '').trim()
  const password = String(form.password || '')

  if (companyName.length < 2 || companyName.length > 100) {
    errors.companyName = 'Company name must be between 2 and 100 characters.'
  }
  if (companyAddress.length < 3 || companyAddress.length > 255) {
    errors.companyAddress = 'Company address must be between 3 and 255 characters.'
  }
  if (city.length < 2 || city.length > 50 || !CITY_REGEX.test(city)) {
    errors.city = 'City must be 2 to 50 letters only.'
  }
  if (!phone) {
    errors.phone = 'Phone number is required.'
  } else if (!PHONE_DIGITS_REGEX.test(phone)) {
    errors.phone = 'Phone number must contain 10 to 15 digits only (no spaces, letters, or symbols).'
  }
  if (!email) {
    errors.email = 'Email address is required.'
  } else if (email.length > 100 || !EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address (e.g. client@company.com).'
  }
  if (!password) {
    if (!passwordOptional) {
      errors.password = 'Password is required.'
    }
  } else if (!PASSWORD_STRENGTH_REGEX.test(password)) {
    errors.password = 'Password must be 8–100 characters and include at least one letter and one number.'
  }

  return errors
}
