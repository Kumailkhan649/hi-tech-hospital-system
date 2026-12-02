// HITECH_SITE_SAFETY_STEP14 — non-invasive protection for all rendered React routes.
// Does not replace field-specific validation or Laravel server-side authorization.
import { Component, useEffect, useState } from 'react'
import './site-safety.css'

class PageErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  componentDidCatch() {
    // Do not display or transmit potentially sensitive error objects or patient data.
  }
  render() {
    if (this.state.hasError) {
      return (
        <main className="ht-site-error-page" role="alert" aria-live="assertive">
          <section className="ht-site-error-panel">
            <span className="ht-site-error-symbol" aria-hidden="true">!</span>
            <h1>Something went wrong on this page</h1>
            <p>Your account and hospital records have not been changed by this error screen. Please try reopening the page.</p>
            <div className="ht-site-error-actions">
              <button type="button" onClick={() => this.setState({ hasError: false })}>Try again</button>
              <button type="button" className="ht-site-error-secondary" onClick={() => window.location.reload()}>Reload page</button>
            </div>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}

function isField(element) {
  return element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement
}

function fieldName(element) {
  const label = element.labels?.[0]?.textContent?.replace(/[*:]/g, '').trim()
  const name = element.getAttribute('aria-label') || label || element.getAttribute('placeholder') || 'this field'
  return name.length > 65 ? name.slice(0, 65) : name
}

function skipField(element) {
  const form = element.closest('form')
  return !form || form.noValidate || form.matches('[data-site-validation="off"], [data-validation-managed="true"]') ||
    element.matches('[data-site-validation="off"]') || element.disabled || !element.willValidate
}

function isSearchInput(element) {
  if (!(element instanceof HTMLInputElement)) return false
  if (element.type === 'search') return true
  if (element.type !== 'text') return false
  const hints = `${element.name} ${element.id} ${element.getAttribute('aria-label') || ''} ${element.placeholder || ''}`
  return /\b(search|find patient|find record|lookup|filter records)\b/i.test(hints)
}

function clearReactCompatibleInput(element) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  if (!setter) return
  setter.call(element, '')
  element.dispatchEvent(new Event('input', { bubbles: true }))
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

function SafetyRuntime() {
  const [notice, setNotice] = useState(null)
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && !navigator.onLine)

  useEffect(() => {
    const ourAriaMarks = new WeakSet()
    let lastNoticeAt = 0
    function notify(message, type = 'warning') {
      const now = Date.now()
      if (now - lastNoticeAt < 1300) return
      lastNoticeAt = now
      setNotice({ message, type })
    }
    function markField(el, show) {
      if (skipField(el)) return
      const invalid = !el.validity.valid
      if (invalid && show) {
        el.classList.add('ht-site-field-invalid')
        if (!el.hasAttribute('aria-invalid')) {
          el.setAttribute('aria-invalid', 'true')
          ourAriaMarks.add(el)
        }
      } else if (!invalid) {
        el.classList.remove('ht-site-field-invalid')
        if (ourAriaMarks.has(el)) {
          el.removeAttribute('aria-invalid')
          ourAriaMarks.delete(el)
        }
      }
    }
    function onInvalid(event) {
      if (!isField(event.target) || skipField(event.target)) return
      markField(event.target, true)
      notify(`Check ${fieldName(event.target)} before continuing.`)
      // Preserve the browser's built-in validation bubble and page-specific handlers.
    }
    function onBlur(event) {
      if (!isField(event.target)) return
      markField(event.target, true)
    }
    function onInput(event) {
      if (!isField(event.target)) return
      markField(event.target, false)
    }
    function onSubmit(event) {
      const form = event.target
      if (!(form instanceof HTMLFormElement)) return
      if (form.noValidate || form.matches('[data-site-validation="off"], [data-validation-managed="true"]')) return
      if (form.checkValidity()) return
      event.preventDefault()
      event.stopPropagation()
      const first = Array.from(form.elements).find(el => isField(el) && !skipField(el) && !el.checkValidity())
      if (first) {
        markField(first, true)
        notify(`Please correct ${fieldName(first)} before saving.`)
      }
      form.reportValidity()
    }
    function onKeyDown(event) {
      if (event.key !== 'Escape' || !isSearchInput(event.target) || !event.target.value) return
      if (event.target.closest('[role="dialog"]')) return
      clearReactCompatibleInput(event.target)
      event.preventDefault()
    }
    function onOnline() { setOffline(false) }
    function onOffline() { setOffline(true) }
    function onRejected(event) {
      const reason = event.reason
      const looksLikeApiError = reason && (reason.isAxiosError || reason.name === 'AxiosError' || reason.name === 'NetworkError')
      if (looksLikeApiError) {
        // No raw response/URL/field values are shown; data may contain patient information.
        notify('A request did not complete. Check your connection or permissions and try again.')
      }
    }
    document.addEventListener('invalid', onInvalid, true)
    document.addEventListener('focusout', onBlur, true)
    document.addEventListener('input', onInput, true)
    document.addEventListener('change', onInput, true)
    document.addEventListener('submit', onSubmit, true)
    document.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('unhandledrejection', onRejected)
    return () => {
      document.removeEventListener('invalid', onInvalid, true)
      document.removeEventListener('focusout', onBlur, true)
      document.removeEventListener('input', onInput, true)
      document.removeEventListener('change', onInput, true)
      document.removeEventListener('submit', onSubmit, true)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('unhandledrejection', onRejected)
    }
  }, [])

  return (
    <div className="ht-site-safety-status" aria-live="polite" aria-atomic="true">
      {offline && <div className="ht-site-safety-notice ht-site-safety-offline" role="status">
        You are offline. Searches and saving may not work until your connection returns.
      </div>}
      {notice && <div className="ht-site-safety-notice" role="status">
        <span>{notice.message}</span>
        <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notification">×</button>
      </div>}
    </div>
  )
}

export default function SiteSafetyShell({ children }) {
  return <PageErrorBoundary><SafetyRuntime />{children}</PageErrorBoundary>
}
