// HITECH_STEP31_SITE_DIALOGS - global, awaitable confirmations and notifications.
// This is deliberately NOT an override of synchronous window.confirm().
let current = null
let queue = []
let listeners = new Set()
let notifications = []
let nextId = 1
let lastToast = { key: '', time: 0 }

function emit() {
  const state = { dialog: current, notifications: [...notifications] }
  for (const listener of listeners) listener(state)
}

function advance() {
  if (!current && queue.length) current = queue.shift()
  emit()
}

function enqueue(kind, message, options = {}) {
  return new Promise((resolve) => {
    const entry = {
      id: nextId++, kind, message: String(message ?? ''),
      title: options.title || (kind === 'confirm' ? 'Please Confirm' : 'Notification'),
      variant: options.variant || 'auto',
      okText: options.okText || (kind === 'confirm' ? 'Confirm' : 'OK'),
      cancelText: options.cancelText || 'Cancel',
      resolve,
    }
    queue.push(entry)
    advance()
  })
}

export function requestSiteConfirm(message, options = {}) {
  return enqueue('confirm', message, options)
}

export function requestSiteAlert(message, options = {}) {
  return enqueue('alert', message, options).then(() => undefined)
}

export function resolveSiteDialog(id, accepted) {
  if (!current || current.id !== id) return
  const finished = current
  current = null
  finished.resolve(finished.kind === 'alert' ? true : Boolean(accepted))
  advance()
}

export function notifySite(message, type = 'info') {
  const text = String(message ?? '').trim().slice(0, 700)
  if (!text) return null
  const now = Date.now()
  const key = `${type}:${text}`
  if (lastToast.key === key && now - lastToast.time < 1200) return null
  lastToast = { key, time: now }
  const toast = { id: nextId++, text, type }
  notifications = [...notifications, toast].slice(-4)
  emit()
  return toast.id
}

export function dismissSiteToast(id) {
  notifications = notifications.filter((item) => item.id !== id)
  emit()
}

export function subscribeSiteDialogs(listener) {
  listeners.add(listener)
  listener({ dialog: current, notifications: [...notifications] })
  return () => { listeners.delete(listener) }
}
