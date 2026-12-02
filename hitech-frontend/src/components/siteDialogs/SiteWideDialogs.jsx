import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Bell, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react'
import {
  dismissSiteToast, notifySite, resolveSiteDialog, subscribeSiteDialogs,
} from './siteDialogBridge.js'
import './site-wide-dialogs.css'

function getIntent(dialog) {
  const value = dialog.message.toLowerCase()
  if (dialog.variant !== 'auto') return dialog.variant
  if (/delete|remove|permanent|waive|erase|discard|revoke|suspend/.test(value)) return 'danger'
  if (/payment|received|paid|transfer|handover|handed|finaliz|verif|assign/.test(value)) return 'warning'
  return 'primary'
}

export default function SiteWideDialogs() {
  const [state, setState] = useState({ dialog: null, notifications: [] })
  const panelRef = useRef(null)
  const cancelRef = useRef(null)
  const okRef = useRef(null)
  const dialog = state.dialog

  useEffect(() => subscribeSiteDialogs(setState), [])

  useEffect(() => {
    const onNotify = (event) => {
      const detail = event.detail || {}
      if (detail.message) notifySite(detail.message, detail.type || 'info')
    }
    window.addEventListener('hitech:notify', onNotify)
    return () => window.removeEventListener('hitech:notify', onNotify)
  }, [])

  useEffect(() => {
    if (!dialog) return undefined
    const originalOverflow = document.body.style.overflow
    const previousFocus = document.activeElement
    document.body.style.overflow = 'hidden'
    const focusHandle = window.requestAnimationFrame(() => {
      ;(dialog.kind === 'confirm' ? cancelRef.current : okRef.current)?.focus()
    })
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        event.preventDefault()
        resolveSiteDialog(dialog.id, false)
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const enabled = Array.from(panelRef.current.querySelectorAll('button:not([disabled])'))
      if (!enabled.length) return
      const first = enabled[0]
      const last = enabled[enabled.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKey, true)
    return () => {
      window.cancelAnimationFrame(focusHandle)
      document.removeEventListener('keydown', handleKey, true)
      document.body.style.overflow = originalOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [dialog?.id])

  useEffect(() => {
    if (!state.notifications.length) return undefined
    const timers = state.notifications.map((item) =>
      window.setTimeout(() => dismissSiteToast(item.id), 6500)
    )
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [state.notifications.map((item) => item.id).join(',')])

  if (typeof document === 'undefined') return null
  const intent = dialog ? getIntent(dialog) : 'primary'
  const Icon = intent === 'danger' ? ShieldAlert : intent === 'warning' ? AlertTriangle : Info
  return createPortal(
    <>
      {state.notifications.length > 0 && (
        <div className="hitech-global-toast-stack" aria-live="polite">
          {state.notifications.map((item) => (
            <section key={item.id} className={`hitech-global-toast hitech-global-toast--${item.type}`} role="status">
              <span className="hitech-global-toast-icon" aria-hidden="true">
                {item.type === 'success' ? <CheckCircle2 size={19} /> : <Bell size={19} />}
              </span>
              <span className="hitech-global-toast-text">{item.text}</span>
              <button type="button" onClick={() => dismissSiteToast(item.id)} aria-label="Dismiss notification"><X size={16} /></button>
            </section>
          ))}
        </div>
      )}
      {dialog && (
        <div className="hitech-site-dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) resolveSiteDialog(dialog.id, false)
        }}>
          <section
            key={dialog.id}
            ref={panelRef}
            className={`hitech-site-dialog-card hitech-site-dialog-card--${intent}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="hitech-site-dialog-title"
            aria-describedby="hitech-site-dialog-body"
          >
            <div className="hitech-site-dialog-head">
              <div className="hitech-site-dialog-symbol" aria-hidden="true"><Icon size={25} strokeWidth={2} /></div>
              <div>
                <span className="hitech-site-dialog-overline">HI TECH DIAGNOSTIC CENTRE</span>
                <h2 id="hitech-site-dialog-title">{dialog.title}</h2>
              </div>
              <button type="button" className="hitech-site-dialog-x" onClick={() => resolveSiteDialog(dialog.id, false)} aria-label="Close"><X size={20}/></button>
            </div>
            <div id="hitech-site-dialog-body" className="hitech-site-dialog-body">{dialog.message}</div>
            <div className="hitech-site-dialog-foot">
              {dialog.kind === 'confirm' && (
                <button type="button" ref={cancelRef} className="hitech-site-dialog-cancel" onClick={() => resolveSiteDialog(dialog.id, false)}>{dialog.cancelText}</button>
              )}
              <button type="button" ref={okRef} className="hitech-site-dialog-accept" onClick={() => resolveSiteDialog(dialog.id, true)}>
                {dialog.okText}
              </button>
            </div>
          </section>
        </div>
      )}
    </>, document.body
  )
}
