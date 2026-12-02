// HITECH_STEP25E: Share ONLY identical simultaneous GETs. Never cache completed reads.
// A changed auth token discards all active keys, preventing cross-user sharing.
const inFlight = new Map()
let currentSessionToken = null

function syncSession() {
  const token = typeof localStorage !== 'undefined'
    ? (localStorage.getItem('token') || '')
    : ''
  if (token !== currentSessionToken) {
    inFlight.clear()
    currentSessionToken = token
  }
}

export function singleFlightRead(key, fetcher) {
  syncSession()
  const identity = String(key)
  const existing = inFlight.get(identity)
  if (existing) return existing

  // Defer request into one microtask so React StrictMode's overlapping mounts
  // and independent components can share the same promise.
  const request = Promise.resolve().then(fetcher)
  inFlight.set(identity, request)
  const release = () => {
    if (inFlight.get(identity) === request) inFlight.delete(identity)
  }
  request.then(release, release)
  return request
}